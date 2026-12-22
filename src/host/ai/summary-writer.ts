import { buildPrompt } from "#src/core/insights/prompt.ts";
import type { Brief } from "#src/core/insights/prompt.ts";
import { sourcesToTry, SummarySource } from "#src/core/insights/summary-source.ts";
import { parseSummary } from "#src/core/insights/summary.ts";
import type { Summary } from "#src/core/insights/summary.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";

import type { Copilot } from "./copilot/copilot.ts";

/** Bold and italic marks Copilot may add, though the prompt asks for plain text */
const EMPHASIS = /\*{1,2}|_{2}/gu;

/**
 * Writes a period's summary, of any span, with the chosen writer: Copilot first when it is
 * chosen, then the model on this PC when Copilot gives nothing
 */
export function createSummaryWriter({
  setting,
  source,
  isLocalModelReady,
  local,
  copilot
}: {
  setting: SettingsStore["aiSummaries"];
  source: SettingsStore["summarySource"];
  isLocalModelReady(): boolean;
  /** Writes with the model on this PC */
  local(brief: Brief): Promise<Summary>;
  copilot: Copilot;
}) {
  function sources() {
    return sourcesToTry({
      isOn: setting.isOn(),
      chosen: source.get(),
      isLocalModelReady: isLocalModelReady()
    });
  }

  async function askCopilot(brief: Brief) {
    const reply = await copilot.ask(buildPrompt(brief));
    return reply === null ? null : parseSummary(reply.replaceAll(EMPHASIS, ""));
  }

  /** How each writer writes; null when it gives nothing and the next one is tried */
  const writers = {
    [SummarySource.COPILOT]: askCopilot,
    [SummarySource.LOCAL]: local
  } satisfies Record<SummarySource, (brief: Brief) => Promise<Summary | null>>;

  return {
    /** Whether any writer can be tried; without one the report goes without words */
    canWrite() {
      return sources().length > 0;
    },
    async write(brief: Brief) {
      for (const writer of sources()) {
        const summary = await writers[writer](brief);
        if (summary !== null) {
          return summary;
        }
      }
      throw new Error("Copilot gave no summary and no model is on this PC");
    }
  };
}

export type SummaryWriter = ReturnType<typeof createSummaryWriter>;
