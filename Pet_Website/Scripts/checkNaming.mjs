// Checks the frontend against the naming standard in docs/Naming.md.
// Run from the project root:   node Scripts/CheckNaming.mjs
//   --strict   also fail on warnings
// No packages needed.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const STRICT = args.includes("--strict");
const ROOT = args.find((a) => !a.startsWith("--")) ?? ".";
const SCAN = ["src", "e2e", "Scripts"];                       // top-level folders that are checked
const IGNORE = new Set(["node_modules", ".git", "dist", "build", "test-results", "playwright-report", "__pycache__"]);
const TOOL_NAMES = new Set(["index.ts", "index.tsx", "vite-env.d.ts"]);   // names that tools expect exactly
const SKIP_FILES = new Set(["placeholder.txt"]);

const errors = [];
const warnings = [];
const error = (path, why) => errors.push(`${path}: ${why}`);
const warn = (path, why) => warnings.push(`${path}: ${why}`);

const isPascal = (s) => /^[A-Z][A-Za-z0-9]*$/.test(s);       // Pet, PetCard, UI
const isCamel = (s) => /^[a-z][A-Za-z0-9]*$/.test(s);        // usePets, getPet
const stemOf = (name) => name.split(".")[0];                  // "Pet.types.ts" -> "Pet"

// ---------------------------------------------------------------- folders and file names
function checkDir(dir, rel) {
  const entries = readdirSync(dir).filter((n) => !IGNORE.has(n));

  // Names that differ only by capitals work on Windows/macOS and break on Linux/Docker.
  const seen = new Map();
  for (const n of entries) {
    const key = n.toLowerCase();
    if (seen.has(key)) error(`${rel}/${n}`, `differs only by capital letters from "${seen.get(key)}"`);
    else seen.set(key, n);
  }

  const folderName = rel.split("/").pop();
  for (const name of entries) {
    const path = join(dir, name);
    const here = `${rel}/${name}`;
    if (statSync(path).isDirectory()) {
      if (!isPascal(name)) error(here, "folder names are PascalCase");
      checkDir(path, here);
    } else {
      checkFile(dir, folderName, name, here);
    }
  }

  // A component folder (Button/Button.tsx) must have an index.ts barrel.
  const component = `${folderName}.tsx`;
  if (entries.includes(component) && statSync(join(dir, component)).size > 0 && !entries.includes("index.ts")) {
    error(rel, `component folder needs an index.ts that exports ${folderName}`);
  }
}

function checkFile(dir, folderName, name, here) {
  if (TOOL_NAMES.has(name) || SKIP_FILES.has(name) || name.startsWith(".")) {
    if (name.endsWith(".ts") || name.endsWith(".tsx")) checkFunctions(join(dir, name), here);
    return;
  }
  if (!isPascal(stemOf(name))) error(here, "file names are PascalCase");

  // Tests mirror the source: UsePets.test.ts sits next to UsePets.ts.
  const test = name.match(/^(.+)\.test\.(tsx?)$/);
  if (test && here.startsWith("./src") && !existsSync(join(dir, `${test[1]}.${test[2]}`))) {
    error(here, `tests mirror the source: expected ${test[1]}.${test[2]} in the same folder`);
  }

  // A component that has its own styles or tests belongs in its own folder.
  const comp = name.match(/^([A-Z][A-Za-z0-9]*)\.tsx$/);
  if (comp && folderName !== comp[1]) {
    const hasOwn = existsSync(join(dir, `${comp[1]}.module.css`)) || existsSync(join(dir, `${comp[1]}.test.tsx`));
    if (hasOwn) warn(here, `has its own styles/tests: move it into a ${comp[1]}/ folder with an index.ts`);
  }

  if (/\.(ts|tsx|js|mjs)$/.test(name) && !name.endsWith(".d.ts")) checkFunctions(join(dir, name), here);
}

// ---------------------------------------------------------------- function and method names
// Functions and methods use camelCase. The one exception: React components in .tsx files are
// functions that React requires to start with a capital letter.
const KEYWORDS = new Set(["if", "for", "while", "switch", "catch", "function", "return", "constructor", "else", "do", "with", "super", "new", "typeof"]);

function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

function checkFunctions(file, here) {
  const isTsx = file.endsWith(".tsx");
  const text = stripComments(readFileSync(file, "utf8"));
  const found = new Set();

  for (const m of text.matchAll(/\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)\s*[<(]/g)) found.add(m[1]);
  for (const m of text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=\n]+)?=\s*(?:async\s*)?(?:function\b|<[^>\n]*>\s*\(|\([^)\n]*\)\s*(?::[^=\n]+)?=>|[A-Za-z_$][\w$]*\s*=>)/g)) found.add(m[1]);
  if (/\bclass\s+\w+/.test(text)) {
    for (const m of text.matchAll(/^[ \t]+(?:(?:public|private|protected|static|async|override|readonly|get|set)\s+)*([A-Za-z_$][\w$]*)\s*(?:<[^>\n]*>)?\s*\([^)\n]*\)\s*(?::\s*[^{=\n]+)?\s*\{/gm)) {
      if (!KEYWORDS.has(m[1])) found.add(m[1]);
    }
  }

  for (const name of found) {
    if (isCamel(name)) continue;
    if (isTsx && isPascal(name)) continue;           // React component
    if (/^[A-Z0-9_]+$/.test(name) && !name.includes("_")) continue;
    error(here, `function "${name}": function and method names use camelCase`);
  }
}

// ---------------------------------------------------------------- run
for (const top of SCAN) {
  const dir = join(ROOT, top);
  if (existsSync(dir)) checkDir(dir, `./${top}`);
}

if (warnings.length) console.log("WARNINGS (not failures)\n" + warnings.map((w) => "  " + w).join("\n") + "\n");
if (errors.length) console.log("ERRORS\n" + errors.map((e) => "  " + e).join("\n") + "\n");
console.log(`${errors.length} error(s), ${warnings.length} warning(s). See docs/Naming.md`);
process.exit(errors.length > 0 || (STRICT && warnings.length > 0) ? 1 : 0);
