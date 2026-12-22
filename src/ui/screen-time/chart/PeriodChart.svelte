<script lang="ts">
  import { hasExtra, Span, SpanExtra } from "#src/core/usage/span/spans.ts";
  import BarChart from "#src/ui/screen-time/chart/BarChart.svelte";
  import { clockHourSchema } from "#src/ui/screen-time/day/hours/clock-hour.ts";
  import HourChart from "#src/ui/screen-time/day/hours/HourChart.svelte";
  import CategoryChart from "#src/ui/screen-time/insights/chart/CategoryChart.svelte";
  import { longestOf } from "#src/ui/shared/app-bars.ts";
  import { usageLabel } from "#src/ui/text/amounts.ts";
  import { barLabel, periodLabel } from "#src/ui/text/periods.ts";
  import type { ScreenTimeView } from "#src/ui/view.ts";

  // A month of days and a year of months fill the same width as a day's hours: narrow bars, unless a span's are wide
  const NARROW_LOOK = {
    width: 25,
    barWidth: 16,
    labelEvery: 5
  };
  const WIDE_LOOK = {
    width: 66,
    barWidth: 40,
    labelEvery: 1
  };
  const WIDE_BARS: readonly Span[] = [Span.MONTH, Span.YEAR];

  interface Props {
    screenTime: ScreenTimeView;
    /** The bar, or hour of a day, the app list is narrowed to */
    picked: number | null;
    onpick(iBar: number): void;
  }

  const props: Props = $props();
  const screenTime = $derived(props.screenTime);
  const barSpan = $derived(screenTime.bars.at(0)?.span ?? Span.DAY);
  const isWide = $derived(WIDE_BARS.includes(barSpan));
  /** The period's report, when its span draws its bars split by category */
  const categoryReport = $derived.by(() => {
    const hasCategoryChart = hasExtra({
      span: screenTime.period.span,
      extra: SpanExtra.CATEGORY_CHART
    });
    if (!hasCategoryChart) {
      return null;
    }

    return screenTime.insights?.report ?? null;
  });
  const longest = $derived(longestOf(screenTime.bars.map(bar => bar.milliseconds)));
  const bars = $derived(
    screenTime.bars.map(bar => ({
      share: bar.milliseconds / longest,
      summary: usageLabel({
        name: periodLabel(bar),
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
    const bar = screenTime.bars[iBar];
    if (bar === undefined) {
      return "";
    }

    return barLabel(bar);
  }
</script>

{#if screenTime.day}
  <HourChart hours={screenTime.day.hours} onpick={props.onpick} {pickedHour} />
{:else if categoryReport}
  <CategoryChart
    onpick={day => props.onpick(screenTime.bars.findIndex(bar => bar.first === day))}
    report={categoryReport}
    selectedDay={pickedDay}
  />
{:else if isWide}
  <BarChart {bars} idPrefix={barSpan} {labelOf} onpick={props.onpick} picked={props.picked} {...WIDE_LOOK} />
{:else}
  <BarChart {bars} idPrefix={barSpan} {labelOf} onpick={props.onpick} picked={props.picked} {...NARROW_LOOK} />
{/if}
