import { SummarySource } from "#src/core/insights/summary-source.ts";
import { GEMMA_LOGO } from "#src/ui/settings/gemma-logo.ts";

// Copilot's logo ships with Windows, so it is read from there rather than bundled
const COPILOT_LOGO = "C:\\Windows\\SystemApps\\MicrosoftWindows.Client.CBS_cw5n1h2txyewy\\Assets\\copilot.png";

const COPILOT_NAME = "Microsoft Copilot";
const LOCAL_CREDIT = "Written on this PC";

/**
 * Each writer's logo, its name in the picker given the local model's name, what picking it means, and the credit
 * under a summary it wrote
 */
export const SUMMARY_SOURCE_LOOKS = {
  [SummarySource.LOCAL]: {
    logo: new TextEncoder().encode(GEMMA_LOGO),
    label: (localName: string) => `${localName}, on this PC`,
    description: `${LOCAL_CREDIT}, so your usage is sent nowhere`,
    credit: LOCAL_CREDIT
  },
  [SummarySource.COPILOT]: {
    logo: COPILOT_LOGO,
    label: () => COPILOT_NAME,
    description: "Written by your Microsoft account's Copilot, so the week's figures go to Microsoft",
    credit: `Written by ${COPILOT_NAME}`
  }
} as const satisfies Record<
  SummarySource,
  {
    logo: string | Uint8Array;
    label(localName: string): string;
    description: string;
    credit: string;
  }
>;
