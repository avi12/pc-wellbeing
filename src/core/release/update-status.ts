import { isoTimeSchema } from "#src/core/duration.ts";
import { percentSchema } from "#src/core/ai-model/model-status.ts";
import { z } from "#src/core/zod.ts";

/** Where keeping the app current stands */
export const UpdateStatus = {
  /** A dev or portable run, which never updates */
  UNAVAILABLE: "unavailable",
  /** Turned off in Settings */
  OFF: "off",
  /** No newer version found, or not looked yet */
  CURRENT: "current",
  CHECKING: "checking",
  DOWNLOADING: "downloading",
  /** A newer version is unpacked and starts on the next restart */
  READY: "ready",
  FAILED: "failed"
} as const;

export type UpdateStatus = (typeof UpdateStatus)[keyof typeof UpdateStatus];

/** What each status allows: looking now, restarting into a new version, and following a running download */
export const UPDATE_STATUSES = {
  [UpdateStatus.UNAVAILABLE]: {
    canCheck: false,
    canRestart: false,
    isDownloading: false
  },
  [UpdateStatus.OFF]: {
    canCheck: false,
    canRestart: false,
    isDownloading: false
  },
  [UpdateStatus.CURRENT]: {
    canCheck: true,
    canRestart: false,
    isDownloading: false
  },
  [UpdateStatus.CHECKING]: {
    canCheck: false,
    canRestart: false,
    isDownloading: false
  },
  [UpdateStatus.DOWNLOADING]: {
    canCheck: false,
    canRestart: false,
    isDownloading: true
  },
  [UpdateStatus.READY]: {
    canCheck: false,
    canRestart: true,
    isDownloading: false
  },
  [UpdateStatus.FAILED]: {
    canCheck: true,
    canRestart: false,
    isDownloading: false
  }
} as const satisfies Record<
  UpdateStatus,
  {
    canCheck: boolean;
    canRestart: boolean;
    isDownloading: boolean;
  }
>;

/**
 * Where updates stand: `current` is the running version (null when not installed), `latest` the newer one being
 * downloaded or ready, `percent` of a running download, `message` of a failed check, `checkedAt` the last check that
 * reached the feed
 */
const updateStateSchema = z
  .object({
    status: z.enum(UpdateStatus),
    isOn: z.boolean(),
    current: z.string().nullable(),
    latest: z.string().nullable(),
    percent: percentSchema,
    message: z.string().nullable(),
    checkedAt: isoTimeSchema.nullable()
  })
  .readonly();

export type UpdateState = z.infer<typeof updateStateSchema>;
