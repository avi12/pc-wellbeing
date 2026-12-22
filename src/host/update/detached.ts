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
  return child;
}

/**
 * Starts a program like `startDetached` and watches it for `graceMs`: true when it still runs by then, or ended
 * cleanly (a version that hands over to another ends at once), false when it failed to start or crashed
 */
export async function startAndConfirm({
  program,
  args,
  graceMs
}: {
  program: string;
  args: readonly string[];
  graceMs: number;
}) {
  const child = startDetached({
    program,
    args
  });
  const { promise, resolve } = Promise.withResolvers<boolean>();
  const timer = setTimeout(() => resolve(true), graceMs);
  child.once("error", () => resolve(false));
  child.once("exit", code => resolve(code === 0));
  const hasStarted = await promise;
  clearTimeout(timer);
  return hasStarted;
}
