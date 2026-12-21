import path from "node:path";

import { z } from "#src/core/zod.ts";

/** A file to download, and what it must be once it is here */
const remoteFileSchema = z
  .object({
    url: z.url({ protocol: /^https$/u }),
    bytes: z.number().int().positive(),
    /** Lowercase hex, as `Hash.digest("hex")` writes it */
    sha256: z.string().regex(/^[\da-f]{64}$/u)
  })
  .readonly();

export type RemoteFile = z.infer<typeof remoteFileSchema>;

/** llama.cpp, which runs the model on the graphics card through Vulkan, or on the processor without one */
export const RUNNER = remoteFileSchema.parse({
  url: "https://github.com/ggml-org/llama.cpp/releases/download/b13522/llama-b13522-bin-win-vulkan-x64.zip",
  bytes: 31_066_112,
  sha256: "2b7482907df180b7a788b8af21fa10eeb0b238c5b2e1dd651015aaaff816b057"
});

/** Gemma 4 E2B, Google's open sibling of the Gemini Nano that writes the summary on Android */
export const MODEL = remoteFileSchema.parse({
  url: "https://huggingface.co/google/gemma-4-E2B-it-qat-q4_0-gguf/resolve/675cff42a74c774d6cb76f76d8eacb49b48c9b93/gemma-4-E2B_q4_0-it.gguf",
  bytes: 3_349_516_256,
  sha256: "fa401b55b07ee70a54c6dae3903c783a6e65064312529ea57175cb5f8dec6634"
});

/** Where the model and its runner live; a file is there under its final name only after its checksum matched */
export function modelPathsIn(folder: string) {
  const runnerFolder = path.join(folder, "llama-b13522");
  return {
    folder,
    runnerArchive: path.join(folder, "llama-b13522.zip"),
    runnerFolder,
    server: path.join(runnerFolder, "llama-server.exe"),
    model: path.join(folder, "gemma-4-E2B_q4_0-it.gguf")
  };
}

export type ModelPaths = ReturnType<typeof modelPathsIn>;
