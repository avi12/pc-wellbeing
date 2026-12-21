import { spawn } from "node:child_process";
import path from "node:path";

/** Starts a program that outlives this process, in its own folder, with no console */
export function startDetached({ program, args }: { program: string; args: readonly string[] }) {
  const child = spawn(program, args, {
    cwd: path.dirname(program),
    detached: true,
    stdio: "ignore"
  });
  child.unref();
}
