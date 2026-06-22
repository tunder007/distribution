#!/usr/bin/env node
// Self-test for Distribution / global-sync. OFFLINE & deterministic. Builds its own throwaway
// SOURCE tree with two fake skills and a TEMP target home under /tmp/distribution-selftest — it
// NEVER touches the real ~/.claude, the real home, or any sibling skill. Asserts:
//   discoverSkills finds both skills · --to-global copies SKILL.md + rule + scripts to the right
//   places in the temp home · a second apply is idempotent (everything unchanged) · --template
//   builds the template dir with the skills + a manifest. Exits non-zero on any failure.
import { fs, path, readText, walkFiles } from "./lib/util.mjs";
import { discoverSkills, planSync, applyPlan, buildTemplate, buildTemplateManifest } from "./lib/run.mjs";

let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? "  ✓" : "  ✗"} ${msg}`); if (!cond) failures++; };

// --- unique temp fixture (never the real home) ---
const base = "/tmp/distribution-selftest";
fs.rmSync(base, { recursive: true, force: true });
const SRC = path.join(base, "src-repo");
const HOME = path.join(base, "fake-home");   // stands in for ~ — global sync writes only here
const TPL = path.join(base, "template-out");
const write = (root, rel, content) => { const abs = path.join(root, rel); fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, content); };

// Two fake skills: foo, bar — each with a Claude SKILL.md, a Cursor rule, and a scripts file.
for (const slug of ["foo", "bar"]) {
  write(SRC, `.claude/skills/${slug}/SKILL.md`, `---\nname: ${slug}\n---\n# ${slug}\nfake skill ${slug}\n`);
  write(SRC, `.cursor/rules/${slug}.mdc`, `---\ndescription: ${slug} rule\n---\n# ${slug} (cursor)\n`);
  write(SRC, `tasks/skill-${slug}/scripts/x.mjs`, `export const ${slug} = () => "${slug}";\n`);
}
// A noise dir under tasks/ with no scripts/ — must NOT be discovered as a skill.
write(SRC, `tasks/not-a-skill/README.md`, `# not a skill\n`);

console.log(`\nDistribution / global-sync — self-test`);
console.log(`source: ${SRC}\ntemp home: ${HOME}\n`);

// --- Discovery ---
const skills = discoverSkills(SRC);
console.log("Discovery");
ok(skills.length === 2, `found exactly 2 skills (got ${skills.length}: ${skills.map((s) => s.slug).join(", ")})`);
const foo = skills.find((s) => s.slug === "foo");
const bar = skills.find((s) => s.slug === "bar");
ok(!!foo && !!bar, "both 'foo' and 'bar' discovered");
ok(foo && foo.skillMd && foo.cursorRule && foo.scriptsDir, "'foo' has all three surfaces (claude+cursor+scripts)");
ok(!skills.some((s) => s.slug === "not-a-skill"), "'not-a-skill' (no scripts/, no shell) is NOT discovered");

// --- Global sync into the TEMP home ---
console.log("Global sync (into temp home)");
const target = { kind: "global", home: HOME };
const plan1 = planSync(SRC, skills, target);
ok(plan1.every((e) => e.action === "copy"), "first plan is all 'copy' (nothing exists yet)");
ok(plan1.every((e) => path.resolve(e.to).startsWith(path.resolve(HOME) + path.sep)), "every destination is inside the temp home (never escapes)");
applyPlan(plan1, { backup: false });
ok(readText(path.join(HOME, ".claude/skills/foo/SKILL.md")) != null, "foo SKILL.md copied to <home>/.claude/skills/foo/");
ok(readText(path.join(HOME, ".cursor/rules/bar.mdc")) != null, "bar.mdc copied to <home>/.cursor/rules/");
ok(readText(path.join(HOME, ".claude/skills/foo/scripts/x.mjs")) != null, "foo scripts bundled under <home>/.claude/skills/foo/scripts/");
ok(!fs.existsSync(path.join(HOME, ".claude/skills/not-a-skill")), "no stray non-skill folder created in home");

// --- Idempotency ---
console.log("Idempotency");
const plan2 = planSync(SRC, skills, target);
const changed = plan2.filter((e) => e.action !== "unchanged");
ok(changed.length === 0, `second plan is a no-op (would change: ${changed.map((e) => path.basename(e.to)).join(", ") || "nothing"})`);

// --- Template build ---
console.log("Template build");
const { applied, extras } = buildTemplate(SRC, skills, TPL, { projectName: "demo", backup: false });
ok(readText(path.join(TPL, ".claude/skills/foo/SKILL.md")) != null, "template has .claude/skills/foo/SKILL.md");
ok(readText(path.join(TPL, ".cursor/rules/bar.mdc")) != null, "template has .cursor/rules/bar.mdc");
ok(readText(path.join(TPL, "tasks/skill-foo/scripts/x.mjs")) != null, "template keeps repo layout tasks/skill-foo/scripts/x.mjs");
const claude = readText(path.join(TPL, "CLAUDE.md"));
const agents = readText(path.join(TPL, "AGENTS.md"));
ok(claude != null && claude === agents, "template CLAUDE.md ≡ AGENTS.md (byte-identical placeholders)");
const manifest = JSON.parse(readText(path.join(TPL, "template-MANIFEST.json")));
ok(Array.isArray(manifest.skills) && manifest.skills.length === 2, "template-MANIFEST.json lists both skills");
ok(manifest.skills.every((s) => s.claude && s.cursor && s.scripts), "manifest records all three surfaces per skill");

// --- safety: assert we never wrote anywhere outside /tmp/distribution-selftest ---
console.log("Safety");
const realHome = process.env.HOME || "";
ok(realHome === "" || !fs.existsSync(path.join(realHome, ".claude/skills/foo")), "real ~/.claude/skills/foo was NOT created");

// --- cleanup ---
fs.rmSync(base, { recursive: true, force: true });

console.log(failures ? `\nSELF-TEST FAILED (${failures} assertion${failures > 1 ? "s" : ""})\n` : `\nSELF-TEST PASSED\n`);
process.exit(failures ? 1 : 0);
