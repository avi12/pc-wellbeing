import { z } from "#src/core/zod.ts";

/** A SHA-256 in lowercase hex, as `Hash.digest("hex")` writes it: the form every download here is checked against */
export const sha256Schema = z.string().regex(/^[\da-f]{64}$/v);

const BYTES_PER_GB = 1_000_000_000;
const SIZE_DECIMALS = 1;

/** A file to download, and what it must be once it is here */
const remoteFileObject = z.object({
  url: z.url({ protocol: /^https$/u }),
  bytes: z.number().int().positive(),
  sha256: sha256Schema
});

/** A file to download, checked and frozen */
export const remoteFileSchema = remoteFileObject.readonly();

export type RemoteFile = z.infer<typeof remoteFileSchema>;

/** A model that writes the summary on this PC, and the file it comes in */
export const localModelSchema = remoteFileObject
  .extend({
    /** Stays the same for the life of the entry, so an installed model is told apart from the current one */
    id: z.string().min(1),
    /** The product name the window shows, such as "Gemma 4" */
    name: z.string().min(1),
    /** The file's name in the model folder */
    fileName: z.string().regex(/^[\w.-]+\.gguf$/u),
    /** A short line about the model, for the window */
    description: z.string().min(1)
  })
  .readonly();

export type LocalModel = z.infer<typeof localModelSchema>;

/**
 * The models this app can run on this PC, newest first. The first one is what
 * gets installed; shipping a new model is adding its entry at the top
 */
export const LOCAL_MODELS = [
  {
    id: "gemma-4-e2b",
    name: "Gemma 4",
    fileName: "gemma-4-E2B_q4_0-it.gguf",
    url: "https://huggingface.co/google/gemma-4-E2B-it-qat-q4_0-gguf/resolve/675cff42a74c774d6cb76f76d8eacb49b48c9b93/gemma-4-E2B_q4_0-it.gguf",
    bytes: 3_349_516_256,
    sha256: "fa401b55b07ee70a54c6dae3903c783a6e65064312529ea57175cb5f8dec6634",
    description: "Google's open sibling of the Gemini Nano that writes the summary on Android"
  }
] as const satisfies readonly LocalModel[];

/** The model a download installs: the newest in the catalog */
export const CURRENT_LOCAL_MODEL: LocalModel = LOCAL_MODELS[0];

/** The newest model of `catalog` whose file is on this PC, or null when none is */
export function installedModelIn({
  catalog,
  isPresent
}: {
  catalog: readonly LocalModel[];
  isPresent(model: LocalModel): boolean;
}) {
  return catalog.find(model => isPresent(model)) ?? null;
}

/** A download's size as the window shows it, such as "3.3 GB" */
export function sizeLabelOf(bytes: number) {
  return `${(bytes / BYTES_PER_GB).toFixed(SIZE_DECIMALS)} GB`;
}
