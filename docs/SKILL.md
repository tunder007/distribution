# Distribution / global-sync — skill specification (AI-optimized)

> **Source of truth for this skill.** This `.md` is written for AI agents (dense, machine-parseable).
> The human view is [`README.html`](./README.html), generated from this file. Per project
> convention: **`.md` = AI optimization, `.html` = human view.**

This skill **packages the other skills so they're reusable everywhere**. It *discovers* whatever
skills a repo contains (now and in future), then distributes them two ways: **globally** into
`~/.claude` + `~/.cursor` (available in every project), and as a **copyable template** that
bootstraps a new repo at this repo's quality bar. It satisfies the Principal's standing decision —
skill scope = **both** (author in-repo *and* package as a template + sync to global) — across all
three target shells (Claude · Codex · Cursor).

- **Task:** [`../09-distribution-template-and-global-sync.md`](../09-distribution-template-and-global-sync.md)
- **Status:** built (self-test passing)
- **Targets:** Claude Code · Codex · Cursor (one source of truth, three shells)

---

## 1. The problem it solves

> *"A skill that only lives in one repo doesn't help the next project."* — task 09

Skills authored in this repo are valuable, but stranded. We need (a) **globally-available** skills
so any project can invoke them, and (b) a **copyable template** that drops the entry-contract,
conventions, and skills into a new repo so "replicate what we did" is one command away. And it must
generalize — discover **whatever skills exist**, not a frozen list — so adding a skill later needs
no change here.

---

## 2. What it does (functionalities)

A pipeline of **5 functionalities**, each documented under [`functionalities/`](./functionalities/)
on a uniform schema (Purpose · Inputs · Expected project structure · How it works · Output · Safety
· Failure modes it prevents).

| # | Functionality | Writes? |
|---|---|---|
| 01 | [Skill discovery](./functionalities/01-skill-discovery.md) | no (analysis) |
| 02 | [Global sync](./functionalities/02-global-sync.md) | yes (gated) |
| 03 | [Template build](./functionalities/03-template-build.md) | yes (gated) |
| 04 | [Idempotent apply & backup](./functionalities/04-idempotent-apply-and-backup.md) | yes (the writer) |
| 05 | [Bootstrap guide](./functionalities/05-bootstrap-guide.md) | no (doc) |

Functionality 01 discovers the skill set; 02/03 plan the two distribution targets; 04 is the shared,
idempotent, backed-up writer both use; 05 is the human procedure ([`bootstrap-new-project.md`](./bootstrap-new-project.md)).

---

## 3. Expected input

| Input | Required | Default | Notes |
|---|---|---|---|
| `[repo]` | no | current working directory | The source repo to discover skills in. |
| `--to-global` | no | off | Select the global target (`<home>/.claude` + `<home>/.cursor`). |
| `--template <dir>` | no | off | Select the template target; build a starter at `<dir>`. |
| `--home <dir>` | no | `process.env.HOME` | Override the home for global sync (self-test uses a TEMP home). |
| `--write` | no | off (dry-run) | Required to actually write. Without it, prints the plan. |
| `--no-backup` | no | off | By default every overwritten file is backed up first. |
| `--name <project>` | no | `your-project` | Name used in the template's placeholder contract. |

**Invocation per agent**
- **Claude Code:** `/skill-distribution [repo]` (Skill tool → `.claude/skills/skill-distribution/SKILL.md`).
- **Codex:** read `AGENTS.md` → run `scripts/sync.mjs [repo]`.
- **Cursor:** rule `skill-distribution.mdc` → same scripts.

**Default is read-only (dry-run).** Nothing is written unless `--write` is passed.

---

## 4. Modes

| Mode | Command | What it does |
|---|---|---|
| **Discover (plan)** | `node scripts/sync.mjs [repo]` | List discovered skills + the global plan. Writes nothing. |
| **Global** | `node scripts/sync.mjs [repo] --to-global [--home D] --write` | Copy skills → `<home>/.claude/skills/`, rules → `<home>/.cursor/rules/`. |
| **Template** | `node scripts/sync.mjs [repo] --template <dir> --write` | Build a copyable starter at `<dir>` (skills + scaffold + manifest). |

---

## 5. Discovery — what counts as a skill

Three independent surfaces, unioned by slug. A skill present in **any** surface is found:

| Surface | Looks like | Becomes |
|---|---|---|
| Claude shell | `.claude/skills/<slug>/SKILL.md` | `skillMd` |
| Cursor shell | `.cursor/rules/<slug>.mdc` | `cursorRule` |
| Implementation | `tasks/skill-<slug>/` (or any `tasks/*` with a `scripts/`) | `scriptsDir` |

The pure core exposes `discoverSkills(root)` → `[{ slug, skillMd, cursorRule, scriptsDir }]`
(sorted, repo-relative posix paths or `null`). A `tasks/*` folder with no `scripts/` and no shell is
**not** a skill — so noise dirs are never distributed.

---

## 6. Where things land

| Source surface | Global target | Template target |
|---|---|---|
| `SKILL.md` | `<home>/.claude/skills/<slug>/SKILL.md` | `<dir>/.claude/skills/<slug>/SKILL.md` |
| `cursorRule` | `<home>/.cursor/rules/<slug>.mdc` | `<dir>/.cursor/rules/<slug>.mdc` |
| `scriptsDir` | `<home>/.claude/skills/<slug>/scripts/**` (bundled) | `<dir>/tasks/skill-<slug>/scripts/**` (repo layout) |

The template additionally writes byte-identical `CLAUDE.md`/`AGENTS.md` placeholders,
[`bootstrap-new-project.md`](./bootstrap-new-project.md), and `template-MANIFEST.json` listing the
included skills. The pure core exposes `planSync(root, skills, target)` → `[{ from, to, action }]`
where `action ∈ { copy, update, unchanged }`.

---

## 7. Output

- **Global:** files under `<home>/.claude/skills/` + `<home>/.cursor/rules/`; backups under
  `<home>/.distribution/backup/<run>/`.
- **Template:** a self-contained starter at `<dir>` (skills + scaffold + manifest); backups under
  `<dir>/.distribution/backup/<run>/`.
- **Plan (default):** a printed list of discovered skills and `copy/update/unchanged` per file.

A captured dry-run for this repo and a sample manifest are under
[`example-output/`](./example-output/).

---

## 8. Safety & determinism guarantees

- **Dry-run by default.** No writes without `--write`; the plan is printed first.
- **Idempotent.** `unchanged` entries are skipped; a second run is a no-op.
- **Backups.** Every overwritten file is copied under `.distribution/backup/<run>/` first.
- **Sandboxed.** Every destination is computed under the chosen target (home or `<dir>`); the writer
  never targets a path outside it. The **self-test passes a TEMP home** and asserts no write escapes
  it — it **never touches the real `~/.claude`**.
- **No secrets / project values** baked into the template (generic placeholders; manifest lists only
  paths).
- **Deterministic.** Zero dependencies; no randomness; the only clock use is the backup folder name
  (never inside a distributed artifact), so outputs are reproducible.

---

## 9. Acceptance criteria (from the task)

- [x] A fresh repo from the template can pass the checker on day one — the template ships the
      entry-contract scaffold + skills, and [`bootstrap-new-project.md`](./bootstrap-new-project.md)
      runs the Optimizer (generate) → Checker (gate).
- [x] The same skill behaves identically via Claude/Codex/Cursor — the three shells reference one
      source (parity by construction; discovery treats all three surfaces as one skill).
- [x] Updating a skill has a defined propagation path — edit in source, re-run the (idempotent,
      content-addressed) sync; dry-run surfaces every `update`, so no silent divergence.
- [x] No secrets or project-specific values in the template (generic placeholders only).

---

## 10. Build status & what's next

- ✅ This spec + the 5 functionality docs + human [`README.html`](./README.html).
- ✅ **Implementation:** [`scripts/`](./scripts/) — zero-dependency Node. Pure core
  [`scripts/lib/run.mjs`](./scripts/lib/run.mjs) (`discoverSkills` / `planSync` / `applyPlan` /
  `buildTemplate` / `buildTemplateManifest`), shared helpers `lib/util.mjs`, thin CLI
  [`scripts/sync.mjs`](./scripts/sync.mjs) (discover/plan · `--to-global` · `--template` · dry-run by
  default · `--write` · backups).
- ✅ **Cross-tool shells:** Claude `.claude/skills/skill-distribution/SKILL.md`, the `AGENTS.md`
  (and identical `CLAUDE.md`) reference, and Cursor `.cursor/rules/skill-distribution.mdc` — all wrap
  `sync.mjs`.
- ✅ **Self-test:** [`scripts/self-test.mjs`](./scripts/self-test.mjs) builds a throwaway source tree
  with two fake skills (`foo`, `bar`) and a TEMP home under `/tmp/distribution-selftest`, and asserts
  discovery finds both, `--to-global` copies SKILL.md + rule + scripts to the right places (never
  escaping the temp home), a second apply is idempotent, and `--template` builds the starter + a
  manifest. **PASSED.** Example output under [`example-output/`](./example-output/).
- ⬜ Optional: a `--prune` mode (remove globally-synced skills no longer in source), and a
  `degit`-able published template repo.

### How to run
```
node tasks/distribution-template-and-global-sync/scripts/sync.mjs .                          # discover + plan (dry-run)
node tasks/distribution-template-and-global-sync/scripts/sync.mjs . --to-global --write       # sync to ~/.claude + ~/.cursor
node tasks/distribution-template-and-global-sync/scripts/sync.mjs . --template ~/dev/starter --write
node tasks/distribution-template-and-global-sync/scripts/self-test.mjs                        # offline gate (temp home)
```
Default is dry-run (read-only). On `--write`, overwritten files are backed up to
`.distribution/backup/<run>/`. Use `--home <dir>` to target a non-default home.

## References
- [`../09-distribution-template-and-global-sync.md`](../09-distribution-template-and-global-sync.md) — the task.
- [`bootstrap-new-project.md`](./bootstrap-new-project.md) — start a new project at LUMEN quality.
- [`../skill-workspace-optimizer/`](../skill-workspace-optimizer/) — generates the entry-contract (bootstrap Step 1).
- [`../skill-deterministic-checker/`](../skill-deterministic-checker/) — the day-one gate (bootstrap Step 2).
- `../README.md`, `../TASKS.json` — the backlog and its "both / template repo" decision.
