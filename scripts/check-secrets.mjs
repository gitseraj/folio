import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "dist-ssr",
  "coverage",
  ".postman",
]);

// Never print the matched value: only the file and line are useful in CI logs.
const PATTERNS = [
  { name: "Google API key", regex: /\bAIza[0-9A-Za-z_-]{30,}\b/ },
  { name: "Folio/Gemini key", regex: /\bAQ\.[A-Za-z0-9_-]{30,}\b/ },
  {
    name: "Bearer token",
    regex: /Bearer\s+[A-Za-z0-9_-]{30,}/,
  },
];

function* files(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name.startsWith(".env") || entry.name === "package-lock.json") {
      continue;
    }

    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* files(path);
      continue;
    }

    if (entry.isFile()) yield path;
  }
}

const findings = [];

for (const path of files(root)) {
  const name = relative(root, path).replaceAll("\\", "/");
  let content;

  try {
    content = readFileSync(path, "utf8");
  } catch {
    continue;
  }

  content.split(/\r?\n/).forEach((line, index) => {
    for (const pattern of PATTERNS) {
      if (pattern.regex.test(line)) {
        findings.push(`${name}:${index + 1} (${pattern.name})`);
        break;
      }
    }
  });
}

const ignore = readFileSync(join(root, ".gitignore"), "utf8");
for (const expected of [".env", ".env.*", "!.env.example", "dist"]) {
  if (!ignore.split(/\r?\n/).includes(expected)) {
    findings.push(`.gitignore is missing "${expected}"`);
  }
}

if (findings.length > 0) {
  console.error("Secret check failed. No values are shown:");
  for (const finding of findings) console.error(`  - ${finding}`);
  process.exit(1);
}

console.log("Secret check passed: no key-like strings and .gitignore is complete.");
