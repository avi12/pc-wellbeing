import { z } from "#src/core/zod.ts";

export const ModelStatus = {
  MISSING: "missing",
  DOWNLOADING: "downloading",
  READY: "ready",
  FAILED: "failed"
} as const;

const MAX_PERCENT = 100;

/** A whole share of something done, 0 to 100 */
export const percentSchema = z.number().int().min(0).max(MAX_PERCENT).brand("Percent");

/** Where the model on this PC stands; `percent` is of a running download, `message` of a failed one */
const modelStateSchema = z
  .object({
    status: z.enum(ModelStatus),
    percent: percentSchema,
    message: z.string().nullable()
  })
  .readonly();

export type ModelState = z.infer<typeof modelStateSchema>;
