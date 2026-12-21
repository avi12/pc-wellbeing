<script lang="ts">
  import { ScreenTimeIdPrefix } from "#src/ui/screen-time/automation-ids.ts";
  import { HOUR_MS } from "#src/core/duration.ts";
  import BarChart from "#src/ui/screen-time/chart/BarChart.svelte";
  import { clockHourSchema, hourSpanLabel } from "#src/ui/screen-time/day/hours/clock-hour.ts";
  import type { ClockHour } from "#src/ui/screen-time/day/hours/clock-hour.ts";
  import { usageLabel } from "#src/ui/text/amounts.ts";
  import { hourLabel } from "#src/ui/text/dates.ts";

  const HOURS_PER_LABEL = 6;
  const HOUR_WIDTH = 33;
  const BAR_WIDTH = 22;

  interface Props {
    /** Milliseconds in each hour of the day */
    hours: readonly number[];
    /** The hour the app list is narrowed to, if any */
    pickedHour: ClockHour | null;
    onpick(hour: ClockHour): void;
  }

  const props: Props = $props();
  // A bar is an hour, so a full one is an hour of use and every day has the same scale
  const bars = $derived(
    props.hours.map((milliseconds, iHour) => ({
      share: milliseconds / HOUR_MS,
      summary: usageLabel({
        name: hourSpanLabel(clockHourSchema.parse(iHour)),
        milliseconds
      })
    }))
  );
</script>

<BarChart
  barWidth={BAR_WIDTH}
  {bars}
  idPrefix={ScreenTimeIdPrefix.HOUR}
  labelEvery={HOURS_PER_LABEL}
  labelOf={hourLabel}
  onpick={iHour => props.onpick(clockHourSchema.parse(iHour))}
  picked={props.pickedHour}
  width={HOUR_WIDTH}
/>
