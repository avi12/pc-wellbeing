import { z } from "#src/core/zod.ts";

/** Who writes the weekly summary */
export const SummarySource = {
  /** Gemma 4, on this PC */
  GEMMA: "gemma",
  /** Microsoft Copilot, as the Microsoft account Windows is signed in to */
  COPILOT: "copilot"
} as const;

export const summarySourceSchema = z.enum(SummarySource);

export type SummarySource = z.infer<typeof summarySourceSchema>;

/**
 * The writers to try for a summary, in order: the chosen one, then Gemma when
 * Copilot gives nothing. Empty while AI summaries are off (they are opt in) or none can write, so the report goes without words
 */
export function sourcesToTry({
  isOn,
  chosen,
  isGemmaReady
}: {
  isOn: boolean;
  chosen: SummarySource;
  isGemmaReady: boolean;
}) {
  if (!isOn) {
    return [];
  }

  const local = isGemmaReady ? [SummarySource.GEMMA] : [];
  return chosen === SummarySource.COPILOT ? [SummarySource.COPILOT, ...local] : local;
}
