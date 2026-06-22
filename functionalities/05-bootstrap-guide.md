# Functionality 05 — Bootstrap guide

**Writes:** no (documentation) · **Idempotent:** yes · **Order:** the human-facing entry point

## Purpose
Turn "replicate what we did" into a **repeatable, three-command procedure**: clone/copy the
template, generate the entry-contract with the Workspace Optimizer, and gate with the Deterministic
Checker. This is the doc that makes the distribution machinery actionable for a new project.

## Inputs
- A source repo (to build the template from) and a destination for the new project.

## Expected project structure
- Source: any repo with skills. Destination: a fresh/empty project root.

## How it works (the procedure)
1. **Step 0 — Template.** Build the starter from a source repo:
   `sync.mjs <source> --template <dir> --write`, then use `<dir>` as the new repo skeleton.
2. **Step 1 — Entry-contract.** Run the Workspace Optimizer
   (`optimize.mjs . --mode init --write`) to replace the placeholders with a real, byte-identical
   `CLAUDE.md`/`AGENTS.md` + `.cursor/rules` + `MANIFEST`.
3. **Step 2 — Gate.** Run the Deterministic Checker (`check.mjs .`) and require the target score.
4. **Optional — Global.** `sync.mjs <source> --to-global --write` to make the skills available in
   every project without copying them in.
5. **Propagation.** Edit a skill in its source, then re-run the sync — the single, no-drift path.

## Output
- `bootstrap-new-project.md` — the one-page guide (this functionality's artifact). It is also
  copied into every built template so a new project carries its own start instructions.

## Safety
- Pure documentation; the commands it lists are themselves dry-run-by-default.
- The guide explicitly notes the temp-home / `--home` escape so the global step never surprises the
  real `~/.claude`.

## Failure modes it prevents
- A new project that *has* the skills but doesn't know the order to apply them (template → optimizer
  → checker).
- A bootstrap that "works on my machine" — every step is a committed, deterministic command.
- The acceptance criterion "a fresh repo from the template passes the checker on day one" being
  aspirational rather than executable.
