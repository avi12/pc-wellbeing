<script lang="ts">
  import { Span } from "#src/core/usage/span/period.ts";
  import BarChart from "#src/ui/screen-time/chart/BarChart.svelte";
  import { clockHourSchema } from "#src/ui/screen-time/day/hours/clock-hour.ts";
  import HourChart from "#src/ui/screen-time/day/hours/HourChart.svelte";
  import WeekChart from "#src/ui/screen-time/week/chart/WeekChart.svelte";
  import { longestOf } from "#src/ui/shared/app-bars.ts";
  import { usageLabel } from "#src/ui/text/amounts.ts";
  import { dayOfMonthLabel, shortMonthLabel } from "#src/ui/text/dates.ts";
  import { barName } from "#src/ui/text/periods.ts";
  import type { ScreenTimeView } from "#src/ui/view.ts";

  // A month's days and a year's months fill the same width as a day's hours
  const MONTH_LOOK = {
    width: 25,
    barWidth: 16,
    labelEvery: 5
  };
  const YEAR_LOOK = {
    width: 66,
    barWidth: 40,
    labelEvery: 1
  };

  interface Props {
    screenTime: ScreenTimeView;
    /** The bar, or hour of a day, the app list is narrowed to */
    picked: number | null;
    onpick(iBar: number): void;
  }

  const props: Props = $props();
  const screenTime = $derived(props.screenTime);
  const span = $derived(screenTime.period.span);
  const longest = $derived(longestOf(screenTime.bars.map(bar => bar.milliseconds)));
  const bars = $derived(
    screenTime.bars.map(bar => ({
      share: bar.milliseconds / longest,
      summary: usageLabel({
        name: barName({
          span,
          first: bar.first
        }),
        milliseconds: bar.milliseconds
      })
    }))
  );
  const pickedDay = $derived.by(() => {
    const { picked } = props;
    if (picked === null) {
      return null;
    }

    return screenTime.bars[picked]?.first ?? null;
  });

  const pickedHour = $derived.by(() => {
    const { picked } = props;
    if (picked === null) {
      return null;
    }

    return clockHourSchema.parse(picked);
  });

  function labelOf(iBar: number) {
    const first = screenTime.bars[iBar]?.first;
    if (first === undefined) {
      return "";
    }

    if (span === Span.YEAR) {
      return shortMonthLabel(first);
    }

    return dayOfMonthLabel(first);
  }
</script>

{#if screenTime.day}
  <HourChart hours={screenTime.day.hours} onpick={props.onpick} {pickedHour} />
{:else if screenTime.weekly}
  <WeekChart
    onpick={day => props.onpick(screenTime.bars.findIndex(bar => bar.first === day))}
    report={screenTime.weekly.report}
    selectedDay={pickedDay}
  />
{:else if span === Span.YEAR}
  <BarChart {bars} idPrefix="month" {labelOf} onpick={props.onpick} picked={props.picked} {...YEAR_LOOK} />
{:else}
  <BarChart {bars} idPrefix="day" {labelOf} onpick={props.onpick} picked={props.picked} {...MONTH_LOOK} />
{/if}
