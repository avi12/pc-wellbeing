<script lang="ts">
  import { KeyboardNavigationMode, XYFocusKeyboardNavigationMode } from "winui-svelte/enums";
  import { automationIdOf } from "#src/ui/shared/automation-id.ts";
  import { ScreenTimeIdPrefix } from "#src/ui/screen-time/automation-ids.ts";
  import { shortDuration } from "#src/core/duration.ts";
  import type { Report } from "#src/core/report/report.ts";
  import type { DayKey } from "#src/core/usage/week.ts";
  import type { ReportBar } from "#src/ui/screen-time/insights/app-cards/app-cards.ts";
  import SeriesFill from "#src/ui/screen-time/insights/chart/SeriesFill.svelte";
  import { longestOf } from "#src/ui/shared/app-bars.ts";
  import { perDayLabel, usageLabel } from "#src/ui/text/amounts.ts";
  import { dateLabel, weekdayLabel } from "#src/ui/text/dates.ts";
  import { dayDescription, seriesLabels } from "#src/ui/text/report-labels.ts";
  import { Border, Button, Grid, StackPanel, TextBlock } from "winui-svelte/components";

  const PLOT_HEIGHT = 170;
  const MIN_PART_HEIGHT = 2;

  interface Props {
    report: Report;
    /** The picked day, shown in full while the others dim; null when none is */
    selectedDay: DayKey | null;
    /** Called with a day whose column is pressed */
    onpick(day: DayKey): void;
  }

  const props: Props = $props();
  const report = $derived(props.report);
  const longestDay = $derived(longestOf(report.bars.map(day => day.milliseconds)));
  const labels = $derived(seriesLabels(report));

  /** "Monday, 21 Dec: 2h 10m", what a day's column says to a screen reader */
  function columnName(day: ReportBar) {
    return usageLabel({
      name: dateLabel(day.first),
      milliseconds: day.milliseconds
    });
  }

  function seriesOf(iSeries: number) {
    const isRest = iSeries === report.categories.length;
    return isRest ? null : iSeries;
  }

  function heightOf(milliseconds: number) {
    return Math.max(Math.round((milliseconds / longestDay) * PLOT_HEIGHT), MIN_PART_HEIGHT);
  }

  function isDimmed(day: DayKey) {
    return props.selectedDay !== null && props.selectedDay !== day;
  }

  // The first part stands on the baseline, so the stack is drawn from its last part down
  function stackOf(parts: readonly number[]) {
    return parts
      .map((milliseconds, iSeries) => ({
        iSeries,
        milliseconds
      }))
      .filter(part => part.milliseconds > 0)
      .toReversed();
  }
</script>

{#snippet column(day: ReportBar)}
  <Grid class="column">
    <StackPanel class="stack">
      <TextBlock class="quiet small total tabular">{shortDuration(day.milliseconds)}</TextBlock>
      {#each stackOf(day.parts) as part (part.iSeries)}
        <Border style:height={`${heightOf(part.milliseconds)}px`} class="part grow">
          <SeriesFill series={seriesOf(part.iSeries)} />
        </Border>
      {/each}
    </StackPanel>
    <TextBlock class="quiet small weekday">{weekdayLabel(day.first)}</TextBlock>
  </Grid>
{/snippet}

<StackPanel class="chart">
  <Grid class="days" tabFocusNavigation={KeyboardNavigationMode.Once} xYFocusKeyboardNavigation={XYFocusKeyboardNavigationMode.Enabled}>
    {#each report.bars as day, iDay (day.first)}
      <!-- A column dims while another day is picked -->
      {#if day.milliseconds > 0 && isDimmed(day.first)}
        <Button style:grid-column={iDay + 1} class="day dimmed" automationId={automationIdOf({ prefix: ScreenTimeIdPrefix.WEEK_DAY, key: iDay })} automationName={columnName(day)} onclick={() => props.onpick(day.first)} toolTip={dayDescription({ report, day })}>{@render column(day)}</Button>
      {:else if day.milliseconds > 0}
        <Button style:grid-column={iDay + 1} class="day" automationId={automationIdOf({ prefix: ScreenTimeIdPrefix.WEEK_DAY, key: iDay })} automationName={columnName(day)} onclick={() => props.onpick(day.first)} toolTip={dayDescription({ report, day })}>{@render column(day)}</Button>
      {:else if isDimmed(day.first)}
        <Grid style:grid-column={iDay + 1} class="inert dimmed" automationId={automationIdOf({ prefix: ScreenTimeIdPrefix.WEEK_DAY, key: iDay })} automationName={columnName(day)}>{@render column(day)}</Grid>
      {:else}
        <Grid style:grid-column={iDay + 1} class="inert" automationId={automationIdOf({ prefix: ScreenTimeIdPrefix.WEEK_DAY, key: iDay })} automationName={columnName(day)}>{@render column(day)}</Grid>
      {/if}
    {/each}
  </Grid>
  <StackPanel class="legend">
    {#each labels as label, iSeries (label)}
      {@const category = report.categories[iSeries]}
      <StackPanel class="key">
        <Border class="swatch"><SeriesFill series={seriesOf(iSeries)} /></Border>
        <TextBlock class="small">{label}</TextBlock>
        {#if category}
          <TextBlock class="quiet small tabular">{perDayLabel(shortDuration(category.average))}</TextBlock>
        {/if}
      </StackPanel>
    {/each}
  </StackPanel>
</StackPanel>

<style>
  .chart {
    gap: 16px;
  }

  .days {
    grid-template-columns: 1fr 1fr 1fr 1fr 1fr 1fr 1fr;
    height: 236px;
  }

  .day,
  .inert {
    background-color: transparent;
  }

  .day {
    justify-content: stretch;
    align-items: stretch;
    align-self: stretch;
    justify-self: stretch;
    padding: 0;
    border-width: 0;
  }

  .column {
    grid-template-rows: 1fr auto;
    background-color: transparent;
  }

  .stack {
    gap: 2px;
    align-self: flex-end;
    justify-self: center;
    width: 72px;
  }

  .part {
    justify-self: center;
    width: 40px;
  }

  .total {
    justify-self: center;
    text-wrap: nowrap;
  }

  .weekday {
    grid-row: 2;
    justify-self: center;
    margin-top: 8px;
  }

  .legend {
    flex-direction: row;
    gap: 20px;
  }

  .key {
    flex-direction: row;
    gap: 6px;
  }

  .swatch {
    align-self: center;
    width: 10px;
    height: 10px;
  }
</style>
