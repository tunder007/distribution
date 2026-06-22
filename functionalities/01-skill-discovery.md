# Functionality 01 — Skill discovery

**Writes:** no (analysis) · **Idempotent:** yes · **Order:** runs first (builds the skill set)

## Purpose
Find **every** skill in a repo — now and in the future — without a hand-maintained list. This is
the single understanding of "what we have to distribute," so the global sync and the template build
both operate on the same, complete set.

## Inputs
- Target repo root (`[repo]`, default: current working directory).

## Expected project structure
- Any layout. Discovery scans three independent surfaces and unions them by slug; a skill present
  in *any* surface is found. Nothing is required.

## How it works (deterministic)
1. **Claude shell** — scan `.claude/skills/*/SKILL.md`; each directory name is a slug with a
   `skillMd`.
2. **Cursor shell** — scan `.cursor/rules/*.mdc`; each file's basename is a slug with a `cursorRule`.
3. **Implementation** — scan `tasks/*/`; any folder containing a `scripts/` directory is a skill.
   `tasks/skill-<slug>/` contributes slug `<slug>`; other `tasks/<name>/` folders with `scripts/`
   contribute slug `<name>`.
4. **Union by slug** — merge the three surfaces into one record per slug:
   `{ slug, skillMd, cursorRule, scriptsDir }` (each a repo-relative posix path or `null`).
5. Drop any record with no surface; sort by slug (stable, deterministic output).

## Output (`discoverSkills(root)`)
```jsonc
[ { "slug": "workspace-optimizer",
    "skillMd": ".claude/skills/workspace-optimizer/SKILL.md",
    "cursorRule": ".cursor/rules/workspace-optimizer.mdc",
    "scriptsDir": "tasks/skill-workspace-optimizer" },
  { "slug": "vercel-deploy", "skillMd": null, "cursorRule": null,
    "scriptsDir": "tasks/skill-vercel-deploy" } ]
```

## Safety
- Read-only. Produces no files; just the list consumed by 02 (global) and 03 (template).
- Honors an ignore-list (`.git`, `node_modules`, build dirs) so it never recurses into noise.

## Failure modes it prevents
- A hand-maintained skill registry that goes stale the moment someone adds a skill (discovery is
  derived from the tree, so new skills appear automatically).
- Distributing a half-defined skill: a folder under `tasks/` with no `scripts/` (and no shell) is
  *not* treated as a skill, so noise dirs are never copied out.
