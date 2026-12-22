import path from "node:path";

import { remoteFileSchema } from "#src/core/ai-model/local-models.ts";
import type { LocalModel } from "#src/core/ai-model/local-models.ts";

/** llama.cpp, which runs the model on the graphics card through Vulkan, or on the processor without one */
export const RUNNER = remoteFileSchema.parse({
  url: "https://github.com/ggml-org/llama.cpp/releases/download/b13522/llama-b13522-bin-win-vulkan-x64.zip",
  bytes: 31_066_112,
  sha256: "2b7482907df180b7a788b8af21fa10eeb0b238c5b2e1dd651015aaaff816b057"
});

/** Where the models and their runner live; a file is there under its final name only after its checksum matched */
export function modelPathsIn(folder: string) {
  const runnerFolder = path.join(folder, "llama-b13522");
  return {
    folder,
    runnerArchive: path.join(folder, "llama-b13522.zip"),
    runnerFolder,
    server: path.join(runnerFolder, "llama-server.exe"),
    /** Where a model of the catalog is kept, by its file name */
    modelFileOf(model: LocalModel) {
      return path.join(folder, model.fileName);
    }
  };
}

export type ModelPaths = ReturnType<typeof modelPathsIn>;
