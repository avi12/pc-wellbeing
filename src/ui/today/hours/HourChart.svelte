<script lang="ts">
  import { clockHourSchema } from "#src/ui/today/hours/clock-hour.ts";
  import type { ClockHour } from "#src/ui/today/hours/clock-hour.ts";
  import { HourLook } from "#src/ui/today/hours/hour-look.ts";
  import HourBar from "#src/ui/today/hours/HourBar.svelte";
  import { hourLabel } from "#src/ui/text/words.ts";
  import { StackPanel, TextBlock } from "winui-svelte/components";

  const LABELED_HOURS = [0, 6, 12, 18];

  interface Props {
    /** Milliseconds in each hour of the day */
    hours: readonly number[];
    /** The hour the app list is narrowed to, if any */
    pickedHour: ClockHour | null;
    onpick(hour: ClockHour): void;
  }

  const props: Props = $props();
  const bars = $derived(
    props.hours.map((milliseconds, iHour) => ({
      hour: clockHourSchema.parse(iHour),
      milliseconds
    }))
  );

  function lookOf(hour: ClockHour) {
    const isNarrowed = props.pickedHour !== null;
    if (!isNarrowed) {
      return HourLook.PLAIN;
    }

    const isPicked = hour === props.pickedHour;
    return isPicked ? HourLook.PICKED : HourLook.DIMMED;
  }
</script>

<StackPanel>
  <StackPanel class="hours">
    {#each bars as { hour, milliseconds } (hour)}
      <HourBar {hour} look={lookOf(hour)} {milliseconds} onpick={props.onpick} />
    {/each}
  </StackPanel>
  <StackPanel class="hours">
    {#each LABELED_HOURS as hour (hour)}
      <TextBlock class="quiet small label tabular">{hourLabel(hour)}</TextBlock>
    {/each}
  </StackPanel>
</StackPanel>

<style>
  .hours {
    flex-direction: row;
  }

  /* Six hours wide */
  .label {
    width: 198px;
    margin-top: 6px;
  }
</style>
