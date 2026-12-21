import { execFileSync } from "node:child_process";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";

const STUB = path.join(import.meta.dirname, "sea-stub.mjs");
const CONFIG_FILE = "sea-config.json";

/**
 * Turns a copy of node.exe into the app's own program with Node's single executable applications: the result starts
 * main.js beside it with no arguments, so a shortcut, Add or remove programs and the updater can start it as is
 */
export async function buildSingleExecutable({
  node,
  output,
  workFolder
}: {
  node: string;
  output: string;
  workFolder: string;
}) {
  const configPath = path.join(workFolder, CONFIG_FILE);
  await writeFile(
    configPath,
    JSON.stringify({
      main: STUB,
      mainFormat: "module",
      output,
      executable: node,
      disableExperimentalSEAWarning: true,
      useCodeCache: false,
      useSnapshot: false,
      execArgv: ["--disable-warning=ExperimentalWarning"]
    })
  );
  execFileSync(process.execPath, ["--build-sea", configPath], {
    stdio: "inherit"
  });
  await rm(configPath);
}
