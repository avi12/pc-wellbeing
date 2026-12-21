<script lang="ts">
  import { shortDuration } from "#src/core/duration.ts";
  import { ModelStatus } from "#src/core/model-status.ts";
  import type { DayKey } from "#src/core/usage/week.ts";
  import type { ModelState } from "#src/core/model-status.ts";
  import SummaryWords from "#src/ui/report/SummaryWords.svelte";
  import WeekChart from "#src/ui/report/chart/WeekChart.svelte";
  import IconText from "#src/ui/shared/IconText.svelte";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, WeeklyView } from "#src/ui/view.ts";
  import { changeLabel } from "#src/ui/text/report-labels.ts";
  import {
    Border,
    Button,
    StackPanel,
    TextBlock
  } from "winui-svelte/components";

  interface Props {
    weekly: WeeklyView;
    model: ModelState;
    act: Act;
    openSettings(): void;
    /** The day the chart shows picked, or null */
    selectedDay: DayKey | null;
    onpickday(day: DayKey): void;
  }

  const props: Props = $props();
  const weekly = $derived(props.weekly);
  const report = $derived(weekly.report);
  const isModelReady = $derived(props.model.status === ModelStatus.READY);
  const hasSummary = $derived(weekly.summary !== null);
  const writeLabel = $derived.by(() => (hasSummary ? "Write it again" : "Write a summary"));
  const pill = $derived.by(() => {
    if (weekly.isCurrentWeek) {
      return "So far";
    }

    return hasSummary ? "AI summary" : "Weekly recap";
  });
  const change = $derived(changeLabel(report));
  const isFinishedWeek = $derived(!weekly.isCurrentWeek && !weekly.isWriting);
</script>

<StackPanel class="panel" automationId="summary">
  <StackPanel class="pills">
    <Border class="pill"><TextBlock class="small strong pill-text">{pill}</TextBlock></Border>
  </StackPanel>

  <SummaryWords {weekly} />

  <StackPanel class="figures">
    <TextBlock class="average tabular" automationId="average">{shortDuration(report.average)}</TextBlock>
    <TextBlock class="quiet figure-note">a day on average</TextBlock>
    {#if change}
      <TextBlock class="strong figure-note tabular">{change}</TextBlock>
    {/if}
  </StackPanel>

  <WeekChart onpick={props.onpickday} {report} selectedDay={props.selectedDay} />

  {#if isFinishedWeek}
    <StackPanel class="footer">
      {#if isModelReady}
        <Button automationId="rewrite" onclick={() => props.act({ kind: ActionKind.REWRITE_SUMMARY })}>
          <IconText glyph="Refresh" text={writeLabel} />
        </Button>
      {:else}
        <Button automationId="get-model" onclick={props.openSettings}><IconText glyph="Download" text="Get AI summaries" /></Button>
      {/if}
      <TextBlock class="quiet small footer-note">
        {#if weekly.hasWriteFailed}
          The summary could not be written. Try again.
        {:else if hasSummary}
          Written on this PC. AI can make mistakes.
        {/if}
      </TextBlock>
    </StackPanel>
  {/if}
</StackPanel>

<style>
  .pills,
  .figures,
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

  .average {
    font-weight: 600;
    font-size: 32px;
  }

  .figure-note {
    align-self: flex-end;
    margin-bottom: 6px;
  }

  .footer-note {
    align-self: center;
  }
</style>
