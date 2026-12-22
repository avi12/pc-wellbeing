<script lang="ts">
  import { ScreenTimeId } from "#src/ui/screen-time/automation-ids.ts";
  import type { InsightsView } from "#src/ui/view.ts";
  import { reportTimeLabel } from "#src/ui/text/dates.ts";
  import { lookBackLabel, stillGoingLabel, writtenAfterLabel } from "#src/ui/text/report-labels.ts";
  import { ProgressRing, StackPanel, TextBlock } from "winui-svelte/components";

  interface Props {
    insights: InsightsView;
  }

  const props: Props = $props();
  const insights = $derived(props.insights);
  const span = $derived(insights.report.period.span);
  const isPastSummary = $derived(insights.summary !== null && !insights.isCurrent);
</script>

{#if insights.isWriting}
  <StackPanel class="writing">
    <ProgressRing class="ring" isActive />
    <TextBlock class="quiet">Writing your summary…</TextBlock>
  </StackPanel>
{:else if isPastSummary && insights.summary}
  <StackPanel class="words">
    <TextBlock class="headline accent" automationId={ScreenTimeId.HEADLINE}>{insights.summary.headline}</TextBlock>
    <TextBlock class="headline" automationId={ScreenTimeId.SUMMARY_TEXT}>{insights.summary.text}</TextBlock>
  </StackPanel>
{:else if insights.isCurrent}
  <StackPanel class="words">
    <TextBlock class="headline">{stillGoingLabel(span)}</TextBlock>
    <TextBlock class="quiet">
      {#if insights.nextReportTime === null}
        {writtenAfterLabel(span)}
      {:else if insights.isEnabled}
        The next report comes on {reportTimeLabel(insights.nextReportTime)}
      {:else}
        Weekly reports are turned off. You can turn them on in the settings.
      {/if}
    </TextBlock>
  </StackPanel>
{:else}
  <TextBlock class="headline">{lookBackLabel(span)}</TextBlock>
{/if}

<style>
  .writing {
    flex-direction: row;
    gap: 8px;
  }

  .ring {
    width: 20px;
    height: 20px;
  }

  .words {
    gap: 4px;
  }

  .headline {
    font-weight: 600;
    font-size: 24px;
    text-wrap: wrap;
  }

  .accent {
    color: var(--accent-text-fill-color-primary);
  }
</style>
