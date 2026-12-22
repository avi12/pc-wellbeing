import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as wait } from "node:timers/promises";

import { MINUTE_MS } from "#src/core/duration.ts";
import { buildPrompt } from "#src/core/insights/prompt.ts";
import type { Brief } from "#src/core/insights/prompt.ts";
import { parseSummary } from "#src/core/insights/summary.ts";
import type { LocalModel } from "#src/core/local-models.ts";
import { z } from "#src/core/zod.ts";

import type { ModelPaths } from "./model-assets.ts";

const LOCALHOST = "127.0.0.1";
const CONTEXT_TOKENS = "4096";
const KEY_BYTES = 16;
const READY_POLL_MS = 250;
/** The first run on a PC compiles the graphics card's programs, which takes a while */
const TIME_LIMIT_MS = 10 * MINUTE_MS;
const MAX_TRIES = 4;
// The sampling Android asks of Gemini Nano
const SAMPLING = {
  temperature: 0.5,
  top_k: 3,
  top_p: 1,
  max_tokens: 400
} as const;

const answerSchema = z.object({
  choices: z.tuple([z.object({ message: z.object({ content: z.string() }) })]).rest(z.unknown())
});

async function freePort() {
  const server = createServer().listen(0, LOCALHOST);
  await once(server, "listening");
  const address = server.address();
  server.close();
  await once(server, "close");

  if (address === null || typeof address === "string") {
    throw new Error("no free port");
  }

  return address.port;
}

async function waitUntilReady({ server, url, signal }: { server: ChildProcess; url: string; signal: AbortSignal }) {
  while (server.exitCode === null) {
    const isReady = await fetch(`${url}/health`, { signal }).then(
      response => response.ok,
      () => false
    );
    if (isReady) {
      return;
    }

    await wait(READY_POLL_MS, undefined, { signal });
  }
  throw new Error(`the model's runner ended with code ${server.exitCode}`);
}

async function ask({ url, key, prompt, signal }: { url: string; key: string; prompt: string; signal: AbortSignal }) {
  const response = await fetch(`${url}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${key}`
    },
    body: JSON.stringify({
      ...SAMPLING,
      messages: [
        {
          role: "user",
          content: prompt
        }
      ],
      chat_template_kwargs: {
        enable_thinking: false
      }
    }),
    signal
  });
  if (!response.ok) {
    throw new Error(`the model's runner answered ${response.status}`);
  }

  const { choices } = answerSchema.parse(await response.json());
  return choices[0].message.content;
}

/**
 * Has the model on this PC put a period's signals into words. Its runner is
 * started for one summary and stopped after it, so between reports it takes
 * no memory; it listens on this PC only
 */
export function createSummarizer({ paths, installed }: { paths: ModelPaths; installed(): LocalModel | null }) {
  /** Writes the summary; aborting `signal` stops the runner at once and rejects */
  return async function summarize({ brief, signal: cancel }: { brief: Brief; signal: AbortSignal }) {
    cancel.throwIfAborted();
    const model = installed();
    if (model === null) {
      throw new Error("no model is on this PC");
    }

    const port = await freePort();
    const url = `http://${LOCALHOST}:${port}`;
    const key = randomBytes(KEY_BYTES).toString("hex");
    const signal = AbortSignal.any([cancel, AbortSignal.timeout(TIME_LIMIT_MS)]);
    const server = spawn(
      paths.server,
      ["-m", paths.modelFileOf(model), "--host", LOCALHOST, "--port", String(port), "-c", CONTEXT_TOKENS, "--no-webui"],
      {
        stdio: "ignore",
        windowsHide: true,
        env: {
          ...process.env,
          LLAMA_API_KEY: key
        }
      }
    );
    function stopServer() {
      server.kill();
    }

    process.once("exit", stopServer);
    signal.addEventListener("abort", stopServer);
    try {
      await once(server, "spawn", { signal });
      await waitUntilReady({
        server,
        url,
        signal
      });
      const prompt = buildPrompt(brief);
      for (let i = 0; i < MAX_TRIES; i++) {
        const summary = parseSummary(
          await ask({
            url,
            key,
            prompt,
            signal
          })
        );
        if (summary !== null) {
          return summary;
        }
      }
      throw new Error("the model kept breaking the format");
    } finally {
      process.off("exit", stopServer);
      signal.removeEventListener("abort", stopServer);
      stopServer();
    }
  };
}
