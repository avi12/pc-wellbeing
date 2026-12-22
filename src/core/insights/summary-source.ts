import { z } from "#src/core/zod.ts";

/** Who writes the weekly summary */
export const SummarySource = {
  /** The model of the local-model catalog that is installed, on this PC */
  LOCAL: "local",
  /** Microsoft Copilot, as the Microsoft account Windows is signed in to */
  COPILOT: "copilot"
} as const;

/** What was stored for the model on this PC before the writer was named for where it runs */
const LEGACY_LOCAL = "gemma";

/** One of the summary writers */
export const summarySourceSchema = z.enum(SummarySource);

/** A stored writer, which also reads the value older versions stored */
export const storedSummarySourceSchema = z.union([
  summarySourceSchema,
  z.literal(LEGACY_LOCAL).transform(() => SummarySource.LOCAL)
]);

export type SummarySource = z.infer<typeof summarySourceSchema>;

/** What tells the writers apart: whether one runs on the model on this PC, and who steps in when it gives nothing */
export const SUMMARY_SOURCES = {
  [SummarySource.LOCAL]: {
    isOnThisPc: true,
    fallback: null
  },
  [SummarySource.COPILOT]: {
    isOnThisPc: false,
    fallback: SummarySource.LOCAL
  }
} as const satisfies Record<
  SummarySource,
  {
    /** Runs on the model on this PC, so it needs one ready, and the settings offer to download it */
    isOnThisPc: boolean;
    fallback: SummarySource | null;
  }
>;

/**
 * The writers to try for a summary, in order: the chosen one, then the model on this PC when
 * Copilot gives nothing. Empty while AI summaries are off or none can write, so the report goes without words
 */
export function sourcesToTry({
  isOn,
  chosen,
  isLocalModelReady
}: {
  isOn: boolean;
  chosen: SummarySource;
  isLocalModelReady: boolean;
}) {
  if (!isOn) {
    return [];
  }

  const sources: SummarySource[] = [];
  for (
    let source: SummarySource | null = chosen;
    source !== null && !sources.includes(source);
    source = SUMMARY_SOURCES[source].fallback
  ) {
    const canWrite = !SUMMARY_SOURCES[source].isOnThisPc || isLocalModelReady;
    if (canWrite) {
      sources.push(source);
    }
  }
  return sources;
}
