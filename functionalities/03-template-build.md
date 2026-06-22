# Functionality 03 — Template build

**Writes:** yes (gated by `--write`) · **Idempotent:** yes · **Order:** after discovery

## Purpose
Produce a **copyable starter** so a new project begins at this repo's quality bar. Where global
sync makes skills available everywhere, the template packages them into a self-contained skeleton
that can be cloned/`degit`-ed as the seed of a new repo.

## Inputs
- The discovered skill set (from functionality 01).
- `--template <dir>` to select this target; `--write` to build; `--name <project>` for the
  placeholder contract; `--no-backup` to skip backups.

## Expected project structure
- Source: a repo with skills. Target: an empty or existing `<dir>` (existing files are backed up
  before overwrite).

## How it works (deterministic)
1. `planSync(root, skills, { kind: "template", dir })` enumerates the skill copies, keeping the
   **in-repo layout** so the result looks like a normal project:
   - `SKILL.md` → `<dir>/.claude/skills/<slug>/SKILL.md`
   - `cursorRule` → `<dir>/.cursor/rules/<slug>.mdc`
   - `scriptsDir` → `<dir>/tasks/skill-<slug>/scripts/**`
2. `buildTemplate` applies that plan, then writes the scaffold extras:
   - `CLAUDE.md` and `AGENTS.md` — **byte-identical placeholders** (generic; no secrets).
   - `bootstrap-new-project.md` — the start guide.
   - `template-MANIFEST.json` — the machine-readable list of included skills + their three surfaces.

## Output
- A starter at `<dir>` containing `.claude/skills/`, `.cursor/rules/`, `tasks/skill-*/scripts/`, the
  two placeholder contracts, the bootstrap guide, and the manifest.
- Backups under `<dir>/.distribution/backup/<run>/` for any overwritten file.

## Safety
- **Dry-run by default**; nothing without `--write`.
- **No secrets / project-specific values** baked in — placeholders are generic; the manifest lists
  only skill paths.
- **Sandboxed to `<dir>`**, idempotent, with backups.

## Failure modes it prevents
- A "template" that drifts from the real skills (it is *generated* from them, every time).
- A starter that ships a project's secrets or hard-coded names (placeholders are generic).
- Divergent `CLAUDE.md` / `AGENTS.md` from the first commit (they are written byte-identical).
