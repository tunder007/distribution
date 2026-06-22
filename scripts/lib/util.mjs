// Shared helpers (standalone so the skill is portable). Deterministic: no random, no clock in artifacts.
import fs from "node:fs";
import path from "node:path";

export const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const posix = (p) => p.split(path.sep).join("/");
export const toJSON = (o) => JSON.stringify(o, null, 2) + "\n";
export const readText = (abs) => { try { return fs.readFileSync(abs, "utf8"); } catch { return null; } };

export const IGNORE_DIRS = new Set([
  ".git", "node_modules", ".next", "dist", "build", "coverage",
  ".vercel", ".turbo", ".cache", ".distribution"
]);

// Recursively list dir-relative posix file paths under `absDir`, honoring IGNORE_DIRS.
export function walkFiles(absDir, rootForRel = absDir) {
  const out = [];
  (function recur(d) {
    let entries;
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    entries.sort((a, b) => cmp(a.name, b.name));
    for (const e of entries) {
      if (IGNORE_DIRS.has(e.name)) continue;
      const abs = path.join(d, e.name);
      if (e.isDirectory()) recur(abs);
      else if (e.isFile()) out.push(posix(path.relative(rootForRel, abs)));
    }
  })(absDir);
  return out.sort(cmp);
}

// List immediate subdirectory names of `absDir` (sorted, ignore-filtered). [] if missing.
export function listDirs(absDir) {
  let entries;
  try { entries = fs.readdirSync(absDir, { withFileTypes: true }); } catch { return []; }
  return entries
    .filter((e) => e.isDirectory() && !IGNORE_DIRS.has(e.name))
    .map((e) => e.name)
    .sort(cmp);
}

export const isFile = (abs) => { try { return fs.statSync(abs).isFile(); } catch { return false; } };
export const isDir  = (abs) => { try { return fs.statSync(abs).isDirectory(); } catch { return false; } };

// Copy a single file, creating parent dirs. Returns the bytes written.
export function copyFile(srcAbs, dstAbs) {
  fs.mkdirSync(path.dirname(dstAbs), { recursive: true });
  const buf = fs.readFileSync(srcAbs);
  fs.writeFileSync(dstAbs, buf);
  return buf;
}

export { fs, path };
