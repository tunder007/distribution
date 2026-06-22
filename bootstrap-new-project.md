# Bootstrap a new project at LUMEN quality

> How to start a fresh repository so it lands at this repo's quality bar on **day one** —
> entry-contract wired, conventions enforced, skills available in Claude · Codex · Cursor, and a
> deterministic gate. Three commands, no secrets carried over.
> Convention: `.md` = AI source of truth · `.html` = human view.

## TL;DR

```bash
# 0. Get the template (built by this skill from whatever skills the source repo had).
node tasks/distribution-template-and-global-sync/scripts/sync.mjs <source-repo> \
     --template ~/dev/my-new-app --write
cp -R ~/dev/my-new-app/. ~/dev/wherever-your-project-lives/   # or: clone it as your repo skeleton

# 1. Generate the real entry-contract (CLAUDE.md ≡ AGENTS.md + .cursor/rules + MANIFEST).
node tasks/skill-workspace-optimizer/scripts/optimize.mjs . --mode init --write

# 2. Gate it. The Deterministic Checker must pass at your target score.
node tasks/skill-deterministic-checker/scripts/check.mjs .
```

That's it: a copyable skeleton → a generated, verifiable contract → a deterministic gate.

## Step 0 — Start from the template

The template is **not** hand-authored; it is produced by this skill from a source repo, so it
always carries whatever skills exist *now* (and any added later). Build it with:

```bash
node tasks/distribution-template-and-global-sync/scripts/sync.mjs <source-repo> --template <dir> --write
```

The template `<dir>` contains:

- `.claude/skills/<slug>/SKILL.md` — every discovered Claude skill (+ its bundled `scripts/`).
- `.cursor/rules/<slug>.mdc` — the Cursor projection of each skill.
- `tasks/skill-<slug>/scripts/**` — the implementations, in the same in-repo layout.
- `CLAUDE.md` and `AGENTS.md` — **byte-identical placeholders** (Step 1 turns them into the real
  contract).
- `bootstrap-new-project.md` — this guide.
- `template-MANIFEST.json` — the machine-readable list of included skills + their three surfaces.

No project-specific values or secrets are baked in — the placeholders are generic and the manifest
lists only skill paths.

## Step 1 — Generate the entry-contract (Workspace Optimizer)

The placeholders are intentionally minimal. The **Workspace Optimizer** detects your new repo's
real structure and writes the authoritative contract:

```bash
node tasks/skill-workspace-optimizer/scripts/optimize.mjs .                  # audit (dry-run, read-only)
node tasks/skill-workspace-optimizer/scripts/optimize.mjs . --mode init --write
```

It guarantees `CLAUDE.md` ≡ `AGENTS.md`, an explicit reading order (a mandatory harness first),
single-source-of-truth designations, truthful pointers, and a `.cursor/rules` mirror — by
construction the criteria the checker measures.

## Step 2 — Gate with the Deterministic Checker

The **Deterministic Checker** is the day-one gate. Run it read-only and require your target score:

```bash
node tasks/skill-deterministic-checker/scripts/check.mjs .
```

It scores AI-optimization + determinism (file inventory, index integrity, link resolution,
entry-contract, schema uniformity, code determinism, drift). A fresh repo bootstrapped this way
should pass the entry-contract criteria immediately, because Step 1 generated them.

## Optional — Make the skills global (every project, no copy)

To have the skills available in **every** repo without copying them in, sync them to your global
agent config once:

```bash
node tasks/distribution-template-and-global-sync/scripts/sync.mjs <source-repo> --to-global         # dry-run plan
node tasks/distribution-template-and-global-sync/scripts/sync.mjs <source-repo> --to-global --write # apply
```

This copies each skill to `~/.claude/skills/<slug>/` (with its `scripts/`) and each rule to
`~/.cursor/rules/<slug>.mdc`. Idempotent; overwrites are backed up. Use `--home <dir>` to target a
different home (the self-test uses a temp home so it never touches your real `~/.claude`).

## Propagation (no silent divergence)

There is one propagation path: **edit the skill in its source repo, then re-run the sync**
(`--to-global` and/or `--template`). The sync is idempotent and content-addressed — unchanged files
are skipped, changed files are updated with a backup — so the global/template copies never silently
drift from the source. To audit drift, run the sync in dry-run mode and look for `update` lines.

## References

- `README.md` — the full distribution spec (this skill).
- `tasks/skill-workspace-optimizer/` — Step 1 (entry-contract generator).
- `tasks/skill-deterministic-checker/` — Step 2 (the gate).
- `functionalities/05-bootstrap-guide.md` — this guide as a functionality.
