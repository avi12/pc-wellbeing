<script lang="ts">
  import PeriodChart from "#src/ui/screen-time/chart/PeriodChart.svelte";
  import { clockHourSchema, hourSpanLabel } from "#src/ui/screen-time/day/hours/clock-hour.ts";
  import Figures from "#src/ui/screen-time/figures/Figures.svelte";
  import PeriodApps from "#src/ui/screen-time/PeriodApps.svelte";
  import PeriodHeader from "#src/ui/screen-time/PeriodHeader.svelte";
  import WeekExtras from "#src/ui/screen-time/week/WeekExtras.svelte";
  import { appsByIdOf } from "#src/ui/shared/app-bars.ts";
  import { barName } from "#src/ui/text/periods.ts";
  import type { Act, ViewState } from "#src/ui/view.ts";
  import { Grid, ScrollViewer, StackPanel } from "winui-svelte/components";

  interface Props {
    view: ViewState;
    act: Act;
    openSettings(): void;
  }

  const props: Props = $props();
  const screenTime = $derived(props.view.screenTime);
  const period = $derived(screenTime.period);
  /** Tells periods apart, so a bar picked in one does not carry over to another */
  const periodKey = $derived(`${period.span} ${period.first}`);
  let picked = $state<{
    periodKey: string;
    bar: number;
  } | null>(null);
  const pickedBar = $derived.by(() => {
    const pick = picked;
    const isPickedHere = pick !== null && pick.periodKey === periodKey;
    if (!isPickedHere) {
      return null;
    }

    return pick.bar;
  });
  const appsById = $derived(appsByIdOf(props.view.apps));
  const listedApps = $derived.by(() => {
    if (pickedBar === null) {
      return screenTime.apps;
    }

    if (screenTime.day) {
      return screenTime.day.hourApps[pickedBar] ?? [];
    }

    return screenTime.bars[pickedBar]?.apps ?? [];
  });
  const narrowedTo = $derived.by(() => {
    if (pickedBar === null) {
      return null;
    }

    if (screenTime.day) {
      return hourSpanLabel(clockHourSchema.parse(pickedBar));
    }

    const bar = screenTime.bars[pickedBar];
    if (bar === undefined) {
      return null;
    }

    return barName({
      span: period.span,
      first: bar.first
    });
  });

  /** Narrows the app list to a bar, or back to the whole period when it is picked again */
  function pick(bar: number) {
    const isPickedAgain = bar === pickedBar;
    if (isPickedAgain) {
      picked = null;
      return;
    }

    picked = {
      periodKey,
      bar
    };
  }
</script>

{#snippet overview()}
  <StackPanel class="panel">
    <Figures {screenTime} />
    <PeriodChart onpick={pick} picked={pickedBar} {screenTime} />
  </StackPanel>
  {#if screenTime.apps.length > 0}
    <PeriodApps apps={listedApps} {appsById} {narrowedTo} onclear={() => (picked = null)} />
  {/if}
{/snippet}

<Grid class="screen-time">
  <PeriodHeader act={props.act} view={props.view} />

  <!-- Only the body enters again when the period changes; the header stays put -->
  {#key periodKey}
    {#if screenTime.weekly}
      {@const weekly = screenTime.weekly}
      <!-- A week's report runs on below its apps, so its body scrolls as a whole -->
      <ScrollViewer class="body-scroll" horizontalScrollBarVisibility="Disabled" horizontalScrollMode="Disabled">
        <StackPanel class="body enter">
          {@render overview()}
          <WeekExtras act={props.act} {appsById} openSettings={props.openSettings} pickedDay={pickedBar} view={props.view} {weekly} />
        </StackPanel>
      </ScrollViewer>
    {:else}
      <Grid class="body filled-body enter">
        {@render overview()}
      </Grid>
    {/if}
  {/key}
</Grid>

<style>
  /* The header and the figures stay put; only the app list scrolls, unless a week's report runs on below it */
  .screen-time {
    grid-template-rows: auto 1fr;
    row-gap: 16px;
  }

  .body-scroll {
    grid-row: 2;
  }

  .body {
    gap: 16px;
  }

  .filled-body {
    grid-template-rows: auto 1fr;
    grid-row: 2;
    row-gap: 16px;
  }

  .panel {
    gap: 24px;
  }
</style>
