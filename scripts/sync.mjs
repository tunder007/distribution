#!/usr/bin/env node
// Distribution / global-sync — CLI. Discovers the skills in a repo and distributes them either to
// the global agent config (<home>/.claude + <home>/.cursor) or into a copyable starter template.
//
// Usage:
//   node sync.mjs [repo]                          # DRY-RUN: list discovered skills + the global plan
//   node sync.mjs [repo] --to-global [--home D]   # copy skills to <home>/.claude + <home>/.cursor
//   node sync.mjs [repo] --template <dir>         # build a copyable starter template at <dir>
//   flags: --write (apply; default is dry-run) · --no-backup · --name <project>
//
// Default is DRY-RUN. Nothing is written unless --write is passed. Idempotent; backs up overwrites.
import os from "node:os";
import { fileURLToPath } from "node:url";
import { fs, path, posix, readText } from "./lib/util.mjs";
import { discoverSkills, planSync, applyPlan, buildTemplate, buildTemplateManifest } from "./lib/run.mjs";

function parseArgs(argv) {
  const a = { repo: ".", toGlobal: false, template: null, home: null, write: false, backup: true, name: "your-project" };
  const rest = argv.slice(2);
  for (let i = 0; i < rest.length; i++) {
    const t = rest[i];
    if (t === "--to-global") a.toGlobal = true;
    else if (t === "--template") a.template = rest[++i];
    else if (t === "--home") a.home = rest[++i];
    else if (t === "--write") a.write = true;
    else if (t === "--no-backup") a.backup = false;
    else if (t === "--name") a.name = rest[++i];
    else if (!t.startsWith("--")) a.repo = t;
  }
  return a;
}

const bootstrapPath = () => path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "bootstrap-new-project.md");

function printPlan(plan, root) {
  const counts = { copy: 0, update: 0, unchanged: 0 };
  for (const e of plan) counts[e.action]++;
  for (const e of plan) {
    const to = posix(e.to);
    console.log(`  ${e.action.padEnd(9)} ${to}`);
  }
  console.log(`\n  ${counts.copy} new · ${counts.update} update · ${counts.unchanged} unchanged`);
}

async function main() {
  const args = parseArgs(process.argv);
  const root = path.resolve(args.repo);
  if (!fs.existsSync(root)) { console.error(`Repo not found: ${root}`); process.exit(2); }

  const skills = discoverSkills(root);
  console.log(`\nDistribution / global-sync — ${path.basename(root)}`);
  console.log(`Discovered ${skills.length} skill(s):`);
  for (const s of skills) {
    const surfaces = [s.skillMd && "claude", s.cursorRule && "cursor", s.scriptsDir && "scripts"].filter(Boolean).join("+");
    console.log(`  • ${s.slug.padEnd(24)} [${surfaces}]`);
  }
  if (!skills.length) { console.log(`\n(no skills found — nothing to distribute.)\n`); return; }

  const runId = new Date().toISOString().replace(/[:.]/g, "-"); // backup folder name only

  // --- TEMPLATE MODE ---
  if (args.template != null) {
    const dir = path.resolve(args.template);
    const backupRoot = path.join(dir, ".distribution", "backup");
    console.log(`\nTarget: TEMPLATE  ${dir}${args.write ? "" : "  (dry-run)"}`);
    const plan = planSync(root, skills, { kind: "template", dir });
    printPlan(plan, root);
    console.log(`  + CLAUDE.md, AGENTS.md (placeholder, byte-identical), bootstrap-new-project.md, template-MANIFEST.json`);
    if (!args.write) { console.log(`\n(dry-run — no files written. Re-run with --write to build the template.)\n`); return; }
    const bootstrapText = readText(bootstrapPath());
    const { applied, extras } = buildTemplate(root, skills, dir, {
      projectName: args.name, bootstrapText, backup: args.backup, backupRoot, runId
    });
    const ex = extras.filter((e) => e.action !== "unchanged").map((e) => e.rel);
    console.log(`\nBuilt template: ${applied.copied.length} new, ${applied.updated.length} updated, ${applied.skipped.length} unchanged. Extras: ${ex.join(", ") || "none changed"}.`);
    console.log(`Manifest: template-MANIFEST.json (${skills.length} skill(s)).` + (args.backup ? `  Backups under .distribution/backup/${runId}/` : ""));
    console.log("");
    return;
  }

  // --- GLOBAL MODE (default plan target too) ---
  const home = path.resolve(args.home || process.env.HOME || os.homedir());
  const backupRoot = path.join(home, ".distribution", "backup");
  const target = { kind: "global", home };
  const plan = planSync(root, skills, target);

  console.log(`\nTarget: GLOBAL  ${path.join(home, ".claude")} + ${path.join(home, ".cursor")}${args.toGlobal && args.write ? "" : "  (dry-run)"}`);
  printPlan(plan, root);

  if (!(args.toGlobal && args.write)) {
    console.log(`\n(dry-run — no files written. Re-run with --to-global --write to copy globally,`);
    console.log(` or --template <dir> --write to build a starter template. --home <dir> overrides $HOME.)\n`);
    return;
  }

  const { copied, updated, skipped } = applyPlan(plan, { backup: args.backup, backupRoot, runId });
  console.log(`\nApplied to global: ${copied.length} new, ${updated.length} updated, ${skipped.length} unchanged.` +
    (args.backup && updated.length ? `  Backups under ${posix(path.relative(home, backupRoot))}/${runId}/` : ""));
  console.log("");
}

main();
