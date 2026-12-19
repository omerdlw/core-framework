import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export function node(cwd, ...args) {
  const result = spawnSync("node", args, {
    cwd,
    encoding: "utf8",
  });
  return {
    code: result.status ?? 1,
    stderr: result.stderr ?? "",
    stdout: result.stdout ?? "",
  };
}

export function write(dir, relPath, content) {
  const file = path.join(dir, relPath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

export function makeTempDir(label) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `bf-${label}-`));
}

export function removeDir(dir) {
  fs.rmSync(dir, { force: true, recursive: true });
}
