import { SUMMARY_SOURCES } from "#src/core/insights/summary-source.ts";
import type { SummarySource } from "#src/core/insights/summary-source.ts";
import { ModelStatus } from "#src/core/ai-model/model-status.ts";

/** What the host does about a missing model on its own */
export const AutoInstallStep = {
  /** Nothing: the model is not needed, is there, is coming, or the user stopped it */
  NONE: "none",
  /** Waits for a connection that is not metered */
  WAIT: "wait",
  /** Starts the download */
  START: "start"
} as const;

/**
 * Whether the model should start downloading by itself: only while AI summaries are on, the chosen writer
 * runs on this PC and no model is there, never over a metered connection, and not again after the user stopped
 * it or it failed (they retry by hand)
 */
export function autoInstallStepOf({
  isOn,
  source,
  status,
  hasUserStopped,
  isMetered
}: {
  isOn: boolean;
  source: SummarySource;
  status: ModelStatus;
  hasUserStopped: boolean;
  isMetered: boolean;
}) {
  const isMissing = status === ModelStatus.MISSING || status === ModelStatus.WAITING;
  const isNeeded = isOn && SUMMARY_SOURCES[source].isOnThisPc && isMissing && !hasUserStopped;
  if (!isNeeded) {
    return AutoInstallStep.NONE;
  }

  return isMetered ? AutoInstallStep.WAIT : AutoInstallStep.START;
}
