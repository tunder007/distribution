# Functionality 04 — Idempotent apply & backup

**Writes:** yes (the only writer) · **Idempotent:** yes · **Order:** executes a plan (02/03)

## Purpose
The shared, content-addressed writer used by both targets. It guarantees the two safety properties
the whole skill rests on: **idempotency** (re-running changes nothing) and **backups** (an overwrite
is always recoverable). It also defines the single **propagation path** that keeps copies from
silently diverging from the source.

## Inputs
- A plan (`[{ from, to, action }]`) from `planSync` / `buildTemplate`.
- `backup` (default on), `backupRoot`, `runId` (a timestamp used only for the backup folder name).

## Expected project structure
- Any. Operates purely on the absolute `from`/`to` paths the plan chose.

## How it works (deterministic)
1. **Classify before writing.** `planSync` compares source and destination bytes and tags each
   entry: `copy` (target absent), `update` (present & differs), `unchanged` (present & identical).
2. **Skip unchanged.** `applyPlan` ignores `unchanged` entries — so a second run is a no-op. This is
   what makes the sync safe to run repeatedly and on a schedule.
3. **Back up updates.** For each `update`, the current target is copied to
   `<backupRoot>/<run>/<target-tree>` *before* the new bytes are written.
4. **Write.** Parent dirs are created on demand; bytes are copied verbatim (deterministic — same
   inputs → same outputs).
5. **Propagation.** Because classification is content-addressed, editing a skill in its source and
   re-running the sync updates exactly the changed files (with a backup) — the defined,
   no-silent-drift path between the in-repo source and the global/template copies.

## Output
- The written/updated files; a `{ copied, updated, skipped }` summary; backups for every overwrite.

## Safety
- Dry-run is the default at the CLI level (this writer only runs under `--write`).
- Never deletes; only copies (and backs up before overwriting).
- Writes only to paths the plan already constrained to the chosen target (home or template dir).

## Failure modes it prevents
- Drift between runs (idempotency guard).
- Unrecoverable overwrites (per-file backups).
- Silent divergence between source and distributed copies (dry-run shows every `update`; applying
  records a backup).
