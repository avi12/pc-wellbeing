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

export const summarySourceSchema = z.enum(SummarySource);

/** A stored writer, which also reads the value older versions stored */
export const storedSummarySourceSchema = z.union([
  summarySourceSchema,
  z.literal(LEGACY_LOCAL).transform(() => SummarySource.LOCAL)
]);

export type SummarySource = z.infer<typeof summarySourceSchema>;

/**
 * The writers to try for a summary, in order: the chosen one, then the model on this PC when
 * Copilot gives nothing. Empty while AI summaries are off (they are opt in) or none can write, so the report goes without words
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

  const local = isLocalModelReady ? [SummarySource.LOCAL] : [];
  return chosen === SummarySource.COPILOT ? [SummarySource.COPILOT, ...local] : local;
}
