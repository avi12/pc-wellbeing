<script lang="ts">
  import PeriodChart from "#src/ui/screen-time/chart/PeriodChart.svelte";
  import { clockHourSchema, hourSpanLabel } from "#src/ui/screen-time/day/hours/clock-hour.ts";
  import Figures from "#src/ui/screen-time/figures/Figures.svelte";
  import PeriodApps from "#src/ui/screen-time/PeriodApps.svelte";
  import PeriodHeader from "#src/ui/screen-time/PeriodHeader.svelte";
  import InsightCards from "#src/ui/screen-time/insights/InsightCards.svelte";
  import SummaryCard from "#src/ui/screen-time/insights/SummaryCard.svelte";
  import { appsByIdOf } from "#src/ui/shared/app-bars.ts";
  import { periodLabel } from "#src/ui/text/periods.ts";
  import type { Act, ViewState } from "#src/ui/view.ts";
  import type { PageTarget } from "#src/ui/shell/pages.ts";
  import { Grid, ScrollViewer, StackPanel } from "winui-svelte/components";

  interface Props {
    view: ViewState;
    act: Act;
    openSettings(): void;
    /** Goes to another page, such as an app's row in Apps and limits */
    open(target: PageTarget): void;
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

    return periodLabel(bar);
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

{#snippet figures()}
  <StackPanel class="panel">
    <Figures {screenTime} />
    <PeriodChart onpick={pick} picked={pickedBar} {screenTime} />
  </StackPanel>
{/snippet}

{#snippet apps()}
  {#if screenTime.apps.length > 0}
    <PeriodApps apps={listedApps} {appsById} {narrowedTo} onclear={() => (picked = null)} open={props.open} />
  {/if}
{/snippet}

<Grid class="screen-time">
  <PeriodHeader act={props.act} view={props.view} />

  <!-- Only the body enters again when the period changes; the header stays put -->
  {#key periodKey}
    {#if screenTime.insights}
      {@const insights = screenTime.insights}
      <!-- The insights lead: the summary tops the period, its cards sit under the chart, and the full app list closes it, so the body scrolls as a whole -->
      <ScrollViewer class="body-scroll" horizontalScrollBarVisibility="Disabled" horizontalScrollMode="Disabled">
        <StackPanel class="body enter">
          <SummaryCard act={props.act} {insights} isAiSummaryOn={props.view.isAiSummaryOn} model={props.view.model} openSettings={props.openSettings} summarySource={props.view.summarySource} />
          {@render figures()}
          <InsightCards {appsById} {insights} {pickedBar} />
          {@render apps()}
        </StackPanel>
      </ScrollViewer>
    {:else}
      <Grid class="body filled-body enter">
        {@render figures()}
        {@render apps()}
      </Grid>
    {/if}
  {/key}
</Grid>

<style>
  /* The header stays put; a period with insights scrolls as a whole, any other keeps its figures and scrolls its app list */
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
