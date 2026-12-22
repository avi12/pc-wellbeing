import { localModelSchema } from "#src/core/ai-model/local-models.ts";
import { z } from "#src/core/zod.ts";

/** Where the model download stands */
export const ModelStatus = {
  MISSING: "missing",
  /** Missing, and the automatic download waits for a connection that is not metered */
  WAITING: "waiting",
  DOWNLOADING: "downloading",
  READY: "ready",
  FAILED: "failed"
} as const;

export type ModelStatus = (typeof ModelStatus)[keyof typeof ModelStatus];

/** What each status allows: writing with the model, and following a running download */
export const MODEL_STATUSES = {
  [ModelStatus.MISSING]: {
    canWrite: false,
    isDownloading: false
  },
  [ModelStatus.WAITING]: {
    canWrite: false,
    isDownloading: false
  },
  [ModelStatus.DOWNLOADING]: {
    canWrite: false,
    isDownloading: true
  },
  [ModelStatus.READY]: {
    canWrite: true,
    isDownloading: false
  },
  [ModelStatus.FAILED]: {
    canWrite: false,
    isDownloading: false
  }
} as const satisfies Record<
  ModelStatus,
  {
    canWrite: boolean;
    isDownloading: boolean;
  }
>;

const MAX_PERCENT = 100;

/** A whole share of something done, 0 to 100 */
export const percentSchema = z.number().int().min(0).max(MAX_PERCENT).brand("Percent");

/** How much of `whole` `part` is, rounded down; a source that sends more than it said stops at the whole */
export function percentOf({ part, whole }: { part: number; whole: number }) {
  const isEmpty = whole <= 0;
  return percentSchema.parse(isEmpty ? 0 : Math.min(MAX_PERCENT, Math.floor((part / whole) * MAX_PERCENT)));
}

/**
 * Where the model on this PC stands; `percent` is of a running download,
 * `message` of a failed one. `installed` is the model that writes now, if any,
 * and `latest` the one a download brings
 */
const modelStateSchema = z
  .object({
    status: z.enum(ModelStatus),
    percent: percentSchema,
    message: z.string().nullable(),
    installed: localModelSchema.nullable(),
    latest: localModelSchema
  })
  .readonly();

export type ModelState = z.infer<typeof modelStateSchema>;

/** Whether an older model is on this PC and the latest can take its place */
export function isUpdateOffered(state: ModelState) {
  return state.installed !== null && state.installed.id !== state.latest.id;
}

/** The model that writes the summary on this PC, or would once downloaded */
export function localModelOf(state: ModelState) {
  return state.installed ?? state.latest;
}
