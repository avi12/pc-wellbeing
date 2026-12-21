import { buildPrompt } from "#src/core/insights/prompt.ts";
import type { Signal } from "#src/core/insights/signal.ts";
import { sourcesToTry, SummarySource } from "#src/core/insights/summary-source.ts";
import { parseSummary } from "#src/core/insights/summary.ts";
import type { Summary } from "#src/core/insights/summary.ts";
import type { SettingsStore } from "#src/host/storage/settings-store.ts";

import type { Copilot } from "./copilot/copilot.ts";

/** Bold and italic marks Copilot may add, though the prompt asks for plain text */
const EMPHASIS = /\*{1,2}|_{2}/gu;

/**
 * Writes a week's summary with the chosen writer: Copilot first when it is
 * chosen, then Gemma on this PC when Copilot gives nothing
 */
export function createSummaryWriter({
  setting,
  source,
  isGemmaReady,
  gemma,
  copilot
}: {
  setting: SettingsStore["aiSummaries"];
  source: SettingsStore["summarySource"];
  isGemmaReady(): boolean;
  gemma(signals: readonly Signal[]): Promise<Summary>;
  copilot: Copilot;
}) {
  function sources() {
    return sourcesToTry({
      isOn: setting.isOn(),
      chosen: source.get(),
      isGemmaReady: isGemmaReady()
    });
  }

  async function askCopilot(signals: readonly Signal[]) {
    const reply = await copilot.ask(buildPrompt(signals));
    return reply === null ? null : parseSummary(reply.replaceAll(EMPHASIS, ""));
  }

  return {
    /** Whether any writer can be tried; without one the report goes without words */
    canWrite() {
      return sources().length > 0;
    },
    async write(signals: readonly Signal[]) {
      for (const writer of sources()) {
        switch (writer) {
          case SummarySource.COPILOT: {
            const summary = await askCopilot(signals);
            if (summary !== null) {
              return summary;
            }

            break;
          }
          case SummarySource.GEMMA:
            return gemma(signals);
        }
      }
      throw new Error("Copilot gave no summary and Gemma 4 is not on this PC");
    }
  };
}

export type SummaryWriter = ReturnType<typeof createSummaryWriter>;
