import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const args = process.argv.slice(2);
const watch = args.includes("--watch");
const appArg = args.find((arg) => !arg.startsWith("--"));

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!appArg) {
  fail("Usage: npm run sync -- <path-to-app> [--watch]");
}

const app = path.resolve(process.cwd(), appArg);
const appPackageFile = path.join(app, "package.json");
if (!fs.existsSync(appPackageFile)) fail(`No package.json in ${app}`);

const appPackage = JSON.parse(fs.readFileSync(appPackageFile, "utf8"));
const declared = {
  ...appPackage.dependencies,
  ...appPackage.devDependencies,
}[pkg.name];
if (!declared) fail(`${app} does not depend on ${pkg.name}`);

const target = path.join(app, "node_modules", ...pkg.name.split("/"));

function build() {
  const result = spawnSync("npm", ["run", "-s", "build"], {
    cwd: root,
    stdio: "inherit",
  });
  return result.status === 0;
}

function copy() {
  if (fs.existsSync(target) && fs.lstatSync(target).isSymbolicLink()) {
    fs.unlinkSync(target);
  }
  fs.rmSync(target, { force: true, recursive: true });
  fs.mkdirSync(target, { recursive: true });
  const entries = ["package.json", ...pkg.files];
  for (const entry of entries) {
    const from = path.join(root, entry);
    if (!fs.existsSync(from)) continue;
    fs.cpSync(from, path.join(target, entry), { recursive: true });
  }
  const time = new Date().toLocaleTimeString();
  console.log(`[${time}] ${pkg.name}@${pkg.version} copied into ${target}`);
}

function sync() {
  if (build()) copy();
  else console.error("Build failed; the app keeps its previous copy.");
}

sync();

if (watch) {
  let timer = null;
  let running = false;
  let again = false;
  const run = () => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    sync();
    running = false;
    if (again) {
      again = false;
      run();
    }
  };
  fs.watch(path.join(root, "src"), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(run, 300);
  });
  console.log(
    "Watching src/. Restart the app's dev server if it keeps an old copy.",
  );
}
