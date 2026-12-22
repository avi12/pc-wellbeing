import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import { MINUTE_MS, SECOND_MS } from "#src/core/duration.ts";
import { z } from "#src/core/zod.ts";

// A token for the personal Microsoft account Windows is signed in to, from
// Microsoft's msalruntime.dll (Git for Windows ships it), silently, through a
// PowerShell helper, so the host never loads the DLL itself

const runFile = promisify(execFile);

/** The helper that prints a token; the build keeps it next to the host's code */
const TOKEN_SCRIPT = path.join(import.meta.dirname, "copilot-token.ps1");
/** Names msalruntime.dll, for the helper and for overriding where this looks for it */
const MSAL_RUNTIME_VARIABLE = "MSALRUNTIME_DLL";
const MSAL_RUNTIME_FILE = "msalruntime.dll";
/** Where Git for Windows keeps its libraries: newer releases moved them from mingw64 to ucrt64 */
const GIT_ENVIRONMENTS = ["ucrt64", "mingw64"] as const;
const POWERSHELL_FLAGS = ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand"] as const;
/** How long a token is reused. They last longer; this keeps one fresh */
const TOKEN_LIFETIME_MS = 20 * MINUTE_MS;
/** The helper waits 20 s for the sign-in, plus PowerShell's start */
const TOKEN_TIME_LIMIT_MS = 45 * SECOND_MS;

/** A token the hub takes: what the helper printed, trimmed, with no whitespace inside and never empty */
export const copilotTokenSchema = z.string().trim().regex(/^\S+$/u).brand<"CopilotToken">();

export type CopilotToken = z.infer<typeof copilotTokenSchema>;

/** Where msalruntime.dll may be, in the order to look: the one the variable names, then Git for Windows' copies, newest layout first */
export function msalRuntimeCandidates(env: Readonly<Record<string, string | undefined>>) {
  const named = env[MSAL_RUNTIME_VARIABLE];
  if (named !== undefined) {
    return [named];
  }

  const roots = [
    env["ProgramFiles"],
    env["ProgramFiles(x86)"],
    env["LOCALAPPDATA"] === undefined ? undefined : path.win32.join(env["LOCALAPPDATA"], "Programs")
  ].filter(root => root !== undefined);
  return roots.flatMap(root =>
    GIT_ENVIRONMENTS.map(environment => path.win32.join(root, "Git", environment, "bin", MSAL_RUNTIME_FILE))
  );
}

/** PowerShell's -EncodedCommand form: the script as UTF-16LE, in base64 */
export function encodeCommand(script: string) {
  return Buffer.from(script, "utf16le").toString("base64");
}

async function windowsToken() {
  const dll = msalRuntimeCandidates(process.env).find(candidate => existsSync(candidate));
  if (dll === undefined) {
    return null;
  }

  const script = await readFile(TOKEN_SCRIPT, "utf8");
  const { stdout } = await runFile("powershell.exe", [...POWERSHELL_FLAGS, encodeCommand(script)], {
    windowsHide: true,
    timeout: TOKEN_TIME_LIMIT_MS,
    env: {
      ...process.env,
      [MSAL_RUNTIME_VARIABLE]: dll
    }
  });
  return copilotTokenSchema.safeParse(stdout).data ?? null;
}

/** Hands out a token, minting one only when the cached one is stale; null when Windows gives none */
export function createTokenSource(now: () => number) {
  let cached: {
    token: CopilotToken;
    minted: number;
  } | null = null;
  return {
    async get() {
      const isFresh = cached !== null && now() - cached.minted < TOKEN_LIFETIME_MS;
      if (isFresh) {
        return cached?.token ?? null;
      }

      const token = await windowsToken().catch(() => null);
      cached =
        token === null
          ? null
          : {
              token,
              minted: now()
            };
      return token;
    },
    /** Forgets the token, for one the hub may have turned away */
    forget() {
      cached = null;
    }
  };
}
