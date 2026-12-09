// Hook PostToolUse: pasa por Prettier y ESLint cada archivo creado o editado.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const input = JSON.parse(readFileSync(0, "utf8"));
const filePath = input.tool_input?.file_path ?? input.tool_response?.filePath;
if (!filePath) process.exit(0);

const file = resolve(root, filePath);
const rel = relative(root, file);
const outside = rel.startsWith("..") || isAbsolute(rel);
const generated = rel.split(sep).some((p) => p === "node_modules" || p === ".next");
if (outside || generated || !existsSync(file)) process.exit(0);

// Se invocan los binarios con node directamente para no depender del shell.
const run = (bin, args) =>
  spawnSync(process.execPath, [join(root, "node_modules", bin), ...args], {
    cwd: root,
    encoding: "utf8",
  });

const failures = [];

const prettier = run("prettier/bin/prettier.cjs", ["--write", "--ignore-unknown", file]);
if (prettier.status !== 0) failures.push(`Prettier:\n${prettier.stderr || prettier.stdout}`);

if ([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"].includes(extname(file))) {
  const eslint = run("eslint/bin/eslint.js", ["--fix", "--no-warn-ignored", file]);
  if (eslint.status !== 0) failures.push(`ESLint:\n${eslint.stdout || eslint.stderr}`);
}

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exitCode = 2; // exit 2 => Claude recibe los errores
}
