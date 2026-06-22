// Core: discover skills in a repo, then plan/apply their distribution to a target (global ~/.claude
// or a copyable template dir). Pure functions; the only writers are applyPlan/buildTemplate, both
// gated by callers. Used by the CLI (sync.mjs) and the self-test, so behavior is identical.
import { fs, path, posix, cmp, toJSON, readText, walkFiles, listDirs, isFile, isDir, copyFile } from "./util.mjs";

// --- DISCOVERY -------------------------------------------------------------

// A "skill" is one source of truth in up to three shells. We key skills by slug and union the
// evidence found across the three discovery surfaces, so a skill present in any surface is found.
//
//   Claude shell : <root>/.claude/skills/<slug>/SKILL.md
//   Cursor shell : <root>/.cursor/rules/<slug>.mdc
//   Scripts/impl : <root>/tasks/skill-<slug>/  (or any tasks/* folder containing scripts/)
//
// Returns: [{ slug, skillMd, cursorRule, scriptsDir }] sorted by slug. Each field is a repo-relative
// posix path or null. A skill is only included if it has at least one non-null surface.
export function discoverSkills(root) {
  const byslug = new Map();
  const get = (slug) => {
    if (!byslug.has(slug)) byslug.set(slug, { slug, skillMd: null, cursorRule: null, scriptsDir: null });
    return byslug.get(slug);
  };

  // 1) Claude skills: .claude/skills/<slug>/SKILL.md
  const claudeSkills = path.join(root, ".claude", "skills");
  for (const slug of listDirs(claudeSkills)) {
    const md = path.join(claudeSkills, slug, "SKILL.md");
    if (isFile(md)) get(slug).skillMd = posix(path.relative(root, md));
  }

  // 2) Cursor rules: .cursor/rules/<slug>.mdc
  const cursorRules = path.join(root, ".cursor", "rules");
  if (isDir(cursorRules)) {
    for (const f of fs.readdirSync(cursorRules).sort(cmp)) {
      if (!f.endsWith(".mdc")) continue;
      const slug = f.slice(0, -4);
      get(slug).cursorRule = posix(path.relative(root, path.join(cursorRules, f)));
    }
  }

  // 3) Implementation: tasks/skill-<slug>/ (canonical) plus any tasks/* folder that has scripts/.
  const tasks = path.join(root, "tasks");
  for (const dir of listDirs(tasks)) {
    const abs = path.join(tasks, dir);
    if (!isDir(path.join(abs, "scripts"))) continue;
    const slug = dir.startsWith("skill-") ? dir.slice("skill-".length) : dir;
    get(slug).scriptsDir = posix(path.relative(root, abs));
  }

  return [...byslug.values()]
    .filter((s) => s.skillMd || s.cursorRule || s.scriptsDir)
    .sort((a, b) => cmp(a.slug, b.slug));
}

// --- PLANNING --------------------------------------------------------------

// Enumerate the concrete file copies a sync to `target` implies for the discovered skills.
// `target` = { kind: "global"|"template", home?, dir? }.
//   global   → SKILL.md  →  <home>/.claude/skills/<slug>/SKILL.md
//              cursorRule →  <home>/.cursor/rules/<slug>.mdc
//              scriptsDir →  <home>/.claude/skills/<slug>/scripts/**   (impl travels with the skill)
//   template → SKILL.md  →  <dir>/.claude/skills/<slug>/SKILL.md
//              cursorRule →  <dir>/.cursor/rules/<slug>.mdc
//              scriptsDir →  <dir>/tasks/skill-<slug>/**               (keep in-repo layout)
//
// Returns [{ from, to, action }] where action is "copy" (to is absent / differs) or "update"
// (to exists and differs) or "unchanged" (to exists and is byte-identical). `from`/`to` are ABSOLUTE.
export function planSync(root, skills, target) {
  const plan = [];
  const add = (fromAbs, toAbs) => {
    const cur = readText(toAbs);
    const next = readText(fromAbs);
    let action = "copy";
    if (cur != null) action = (cur === next) ? "unchanged" : "update";
    plan.push({ from: fromAbs, to: toAbs, action });
  };

  for (const s of skills) {
    const skillRoot = target.kind === "global"
      ? path.join(target.home, ".claude", "skills", s.slug)
      : path.join(target.dir, ".claude", "skills", s.slug);
    const cursorRoot = target.kind === "global"
      ? path.join(target.home, ".cursor", "rules")
      : path.join(target.dir, ".cursor", "rules");

    if (s.skillMd) add(path.join(root, s.skillMd), path.join(skillRoot, "SKILL.md"));
    if (s.cursorRule) add(path.join(root, s.cursorRule), path.join(cursorRoot, `${s.slug}.mdc`));

    if (s.scriptsDir) {
      const srcAbs = path.join(root, s.scriptsDir, "scripts");
      const dstBase = target.kind === "global"
        ? path.join(skillRoot, "scripts")                         // impl bundled under the skill
        : path.join(target.dir, "tasks", `skill-${s.slug}`, "scripts"); // keep repo layout
      for (const rel of walkFiles(srcAbs)) add(path.join(srcAbs, rel), path.join(dstBase, rel));
    }
  }
  // Stable order: by destination path.
  plan.sort((a, b) => cmp(a.to, b.to));
  return plan;
}

// --- APPLY (writer) --------------------------------------------------------

// Execute a plan. Idempotent: "unchanged" entries are skipped. Backs up overwritten files
// (action "update") to <backupRoot>/<run>/<basename-of-target-tree> unless backup=false.
// Never writes outside the destinations the plan already chose.
export function applyPlan(plan, { backup = true, backupRoot, runId = "run" } = {}) {
  const copied = [], updated = [], skipped = [];
  for (const e of plan) {
    if (e.action === "unchanged") { skipped.push(e.to); continue; }
    if (e.action === "update" && backup && backupRoot) {
      const bak = path.join(backupRoot, runId, posix(e.to).replace(/^([A-Za-z]:)?[\/\\]/, ""));
      fs.mkdirSync(path.dirname(bak), { recursive: true });
      fs.copyFileSync(e.to, bak);
    }
    copyFile(e.from, e.to);
    (e.action === "update" ? updated : copied).push(e.to);
  }
  return { copied, updated, skipped };
}

// --- TEMPLATE SCAFFOLD -----------------------------------------------------

// The minimal entry-contract placeholder a fresh project starts from. Deliberately tiny: the
// Workspace Optimizer rewrites it into a real contract; the Deterministic Checker gates it.
export function entryContractPlaceholder(projectName = "your-project") {
  return `# ${projectName}

> Placeholder entry-contract. Run the Workspace Optimizer to generate the real one
> (\`CLAUDE.md\` ≡ \`AGENTS.md\`), then the Deterministic Checker to gate it.
> Convention: \`.md\` = AI source of truth · \`.html\` = human view.

## Where to start (any agent)

- **Skills:** \`.claude/skills/\` — the bundled skills (also mirrored as \`.cursor/rules/*.mdc\`).
- **Bootstrap:** see \`bootstrap-new-project.md\` for the one-command path to LUMEN quality.

## Bundled skills

<!-- listed in template MANIFEST.json -->
`;
}

// Build the template MANIFEST describing what the starter contains. Deterministic (no timestamps).
export function buildTemplateManifest(skills) {
  return {
    template: "lumen-skill-template",
    description: "Copyable starter: entry-contract scaffold + .claude/skills + .cursor/rules + tasks/skill-* scripts.",
    skills: skills.map((s) => ({
      slug: s.slug,
      claude: s.skillMd ? `.claude/skills/${s.slug}/SKILL.md` : null,
      cursor: s.cursorRule ? `.cursor/rules/${s.slug}.mdc` : null,
      scripts: s.scriptsDir ? `tasks/skill-${s.slug}/scripts/` : null
    })),
    bootstrap: "bootstrap-new-project.md",
    note: "Run Workspace Optimizer to generate CLAUDE.md/AGENTS.md, then Deterministic Checker as the gate."
  };
}

// Build a template at target.dir. Writes the skills (via planSync+applyPlan), plus the
// entry-contract placeholders (CLAUDE.md/AGENTS.md byte-identical), bootstrap guide, and MANIFEST.
// Returns { plan, applied, extras }.
export function buildTemplate(root, skills, dir, { projectName, bootstrapText, backup = true, backupRoot, runId = "run" } = {}) {
  const plan = planSync(root, skills, { kind: "template", dir });
  const applied = applyPlan(plan, { backup, backupRoot, runId });

  const placeholder = entryContractPlaceholder(projectName);
  const extras = [];
  const writeExtra = (rel, content) => {
    const abs = path.join(dir, rel);
    const cur = readText(abs);
    if (cur === content) { extras.push({ rel, action: "unchanged" }); return; }
    if (cur != null && backup && backupRoot) {
      const bak = path.join(backupRoot, runId, "template", rel);
      fs.mkdirSync(path.dirname(bak), { recursive: true });
      fs.writeFileSync(bak, cur);
    }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
    extras.push({ rel, action: cur == null ? "create" : "update" });
  };
  writeExtra("CLAUDE.md", placeholder);
  writeExtra("AGENTS.md", placeholder); // byte-identical with CLAUDE.md
  if (bootstrapText != null) writeExtra("bootstrap-new-project.md", bootstrapText);
  writeExtra("template-MANIFEST.json", toJSON(buildTemplateManifest(skills)));

  return { plan, applied, extras };
}
