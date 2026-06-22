# Functionality 02 — Global sync

**Writes:** yes (gated by `--write`) · **Idempotent:** yes · **Order:** after discovery

## Purpose
Make the discovered skills available in **every** project by copying them into the user's global
agent config — `<home>/.claude/skills/` (Claude) and `<home>/.cursor/rules/` (Cursor) — so a skill
authored once in a repo is usable everywhere without per-repo copying.

## Inputs
- The discovered skill set (from functionality 01).
- `--to-global` to select this target; `--home <dir>` to override the home (default
  `process.env.HOME`); `--write` to apply; `--no-backup` to skip backups.

## Expected project structure
- Source: a repo with skills (any of the three surfaces). Target: any home directory; the
  `.claude/` and `.cursor/` trees are created on demand.

## How it works (deterministic)
1. `planSync(root, skills, { kind: "global", home })` enumerates concrete file copies:
   - `SKILL.md` → `<home>/.claude/skills/<slug>/SKILL.md`
   - `cursorRule` → `<home>/.cursor/rules/<slug>.mdc`
   - `scriptsDir` → `<home>/.claude/skills/<slug>/scripts/**` (the implementation travels *with*
     the skill, so the global copy is runnable).
2. Each planned copy is tagged `copy` (new), `update` (exists, differs), or `unchanged` (identical).
3. Default = print the plan, write nothing. With `--write`, `applyPlan` executes it: skips
   `unchanged`, backs up each `update` target first, copies the rest.

## Output
- Files under `<home>/.claude/skills/` and `<home>/.cursor/rules/`.
- Backups of overwritten files under `<home>/.distribution/backup/<run>/` (unless `--no-backup`).
- A printed summary: `N new · N update · N unchanged`.

## Safety
- **Dry-run by default** — nothing without `--write`.
- **Sandboxed** — every destination is computed under the chosen `home`; the plan never targets a
  path outside it (the self-test asserts this, using a temp home — it never touches the real `~`).
- **Backups + idempotent** — overwrites are saved; a second run is a no-op.

## Failure modes it prevents
- A skill that helps only the repo it was born in (now it is global).
- Clobbering a customized global copy without a backup.
- A self-test or run that accidentally writes to the real `~/.claude` (the home is always explicit
  and the self-test passes a temp one).
