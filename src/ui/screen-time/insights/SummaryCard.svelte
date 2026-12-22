<script lang="ts">
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { ScreenTimeId } from "#src/ui/screen-time/automation-ids.ts";
  import { sourcesToTry } from "#src/core/insights/summary-source.ts";
  import type { SummarySource } from "#src/core/insights/summary-source.ts";
  import { MODEL_STATUSES, ModelStatus } from "#src/core/ai-model/model-status.ts";
  import type { ModelState } from "#src/core/ai-model/model-status.ts";
  import SummaryWords from "#src/ui/screen-time/insights/SummaryWords.svelte";
  import IconText from "#src/ui/shared/IconText.svelte";
  import { installLabelOf } from "#src/ui/text/kinds/model-status-words.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, InsightsView } from "#src/ui/view.ts";
  import { summaryNoteLabel, summaryPillLabel, writeSummaryLabel } from "#src/ui/text/report-labels.ts";
  import {
    Border,
    Button,
    HyperlinkButton,
    ProgressBar,
    StackPanel,
    TextBlock
  } from "winui-svelte/components";

  interface Props {
    insights: InsightsView;
    model: ModelState;
    isAiSummaryOn: boolean;
    summarySource: SummarySource;
    act: Act;
    openSettings(): void;
  }

  const CANCEL_LABEL = "Cancel";

  const props: Props = $props();
  const insights = $derived(props.insights);
  const status = $derived(MODEL_STATUSES[props.model.status]);
  // Copilot writes without the model on this PC, so only a missing model with no writer left shows the download
  const canWrite = $derived(
    sourcesToTry({
      isOn: props.isAiSummaryOn,
      chosen: props.summarySource,
      isLocalModelReady: status.canWrite
    }).length > 0
  );
  const hasSummary = $derived(insights.summary !== null);
  const span = $derived(insights.report.period.span);
  const summaryNote = $derived(
    summaryNoteLabel({
      span,
      isInterim: insights.isCurrent && insights.summaryUntil !== null,
      source: insights.summary?.source ?? null
    })
  );
  const writeLabel = $derived(
    writeSummaryLabel({
      isCurrent: insights.isCurrent,
      hasSummary
    })
  );
  const installLabel = $derived(installLabelOf(props.model.status));
  const pill = $derived(
    summaryPillLabel({
      span,
      isCurrent: insights.isCurrent,
      hasSummary,
      until: insights.summaryUntil
    })
  );
  // The first minutes of a period hold nothing to write about yet
  const hasUsage = $derived(insights.report.milliseconds > 0);
  const isWaiting = $derived(props.model.status === ModelStatus.WAITING);
  const hasFailed = $derived(props.model.status === ModelStatus.FAILED);
</script>

<StackPanel class="panel" automationId={ScreenTimeId.SUMMARY}>
  <StackPanel class="pills">
    <Border class="pill"><TextBlock class="small strong pill-text">{pill}</TextBlock></Border>
  </StackPanel>

  <SummaryWords {insights} />

  {#if insights.isWriting}
    <StackPanel class="footer">
      <Button
        automationId={ScreenTimeId.CANCEL_SUMMARY}
        automationName={CANCEL_LABEL}
        isEnabled={insights.isWriting}
        onclick={() => {
          if (!insights.isWriting) {
            return;
          }

          props.act({ kind: ActionKind.CANCEL_SUMMARY });
        }}>{CANCEL_LABEL}</Button
      >
    </StackPanel>
  {:else if !props.isAiSummaryOn}
    <StackPanel class="footer">
      <TextBlock class="quiet small footer-note">AI summaries are off</TextBlock>
      <HyperlinkButton automationId={ScreenTimeId.OPEN_AI_SETTINGS} onclick={props.openSettings}>Turn them on in Settings</HyperlinkButton>
    </StackPanel>
  {:else if canWrite}
    {#if hasUsage}
      <StackPanel class="footer">
        <Button automationId={ScreenTimeId.REWRITE} automationName={writeLabel} onclick={() => props.act({ kind: ActionKind.REWRITE_SUMMARY })}>
          <IconText glyph={Glyph.REWRITE}>{writeLabel}</IconText>
        </Button>
        <TextBlock class="quiet small footer-note">
          {#if insights.hasWriteFailed}
            The summary could not be written. Try again.
          {:else if hasSummary}
            {summaryNote}
          {/if}
        </TextBlock>
      </StackPanel>
    {/if}
  {:else if status.isDownloading}
    <StackPanel class="footer">
      <ProgressBar class="progress" automationName="AI model download" value={props.model.percent} />
      <TextBlock class="quiet small footer-note tabular">Getting the AI model ready, {props.model.percent}%</TextBlock>
    </StackPanel>
  {:else}
    <StackPanel class="footer">
      <Button automationId={ScreenTimeId.INSTALL_MODEL} automationName={installLabel} onclick={() => props.act({ kind: ActionKind.INSTALL_MODEL })}>
        <IconText glyph={Glyph.DOWNLOAD}>{installLabel}</IconText>
      </Button>
      <TextBlock class="quiet small footer-note">
        {#if hasFailed}
          Couldn't get the AI model: {props.model.message}
        {:else if isWaiting}
          The AI model downloads once you're off a metered connection
        {:else}
          The AI model isn't on this PC yet
        {/if}
      </TextBlock>
    </StackPanel>
  {/if}
</StackPanel>

<style>
  .pills,
  .footer {
    flex-direction: row;
    gap: 8px;
  }

  .pill {
    padding: 4px 10px;
    border-radius: 12px;
    background-color: var(--accent-fill-color-default);
  }

  .pill-text {
    color: var(--text-on-accent-fill-color-primary);
  }

  .footer-note {
    align-self: center;
  }

  .progress {
    align-self: center;
    width: 160px;
  }
</style>
