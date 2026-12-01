// Sous Windows, VS Code peut ouvrir le terminal avec une lettre de lecteur en
// minuscule (c:\...). Vitest charge alors deux copies de son runner et tous les
// tests échouent (« Vitest failed to find the current suite »). On normalise
// le répertoire courant avant de lancer Vitest. Sans effet hors Windows.
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const cwd = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const vitestPackage = createRequire(join(cwd, "package.json")).resolve("vitest/package.json");
const vitest = join(dirname(vitestPackage), "vitest.mjs");
const result = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], { cwd, stdio: "inherit" });
process.exit(result.status ?? 1);
