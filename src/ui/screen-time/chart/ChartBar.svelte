<script lang="ts">
  import { BarLook } from "#src/ui/screen-time/chart/bar-look.ts";
  import { Border, Button, Grid } from "winui-svelte/components";

  const PLOT_HEIGHT = 110;
  // A neutral grey at low alpha reads on both themes
  const HOVER_RESOURCES = {
    "--button-background-pointer-over": "rgba(128, 128, 128, 0.22)",
    "--button-background-pressed": "rgba(128, 128, 128, 0.32)"
  };
  const MIN_BAR_HEIGHT = 2;

  interface Props {
    /** How full the bar is, from 0 to 1 */
    share: number;
    /** What the bar says, in its tooltip and to screen readers */
    summary: string;
    look: BarLook;
    /** The width the bar takes in its row, and the width of the bar drawn in it */
    width: number;
    barWidth: number;
    automationId: string;
    onpick(): void;
  }

  const props: Props = $props();
  const isUnused = $derived(props.share === 0);
  const pickedSummary = $derived(`${props.summary}, showing its apps`);
  const height = $derived(`${Math.max(Math.round(props.share * PLOT_HEIGHT), MIN_BAR_HEIGHT)}px`);
  const width = $derived(`${props.width}px`);
  const barWidth = $derived(`${props.barWidth}px`);
</script>

{#if isUnused}
  <Grid style:width style:min-width={width} class="slot" automationId={props.automationId} automationName={props.summary} />
{:else if props.look === BarLook.PICKED}
  <Button style:width style:min-width={width} class="slot" automationId={props.automationId} automationName={pickedSummary} onclick={props.onpick} resources={HOVER_RESOURCES} toolTip={props.summary}>
    <Grid style:width={barWidth} class="plot"><Border style:height class="bar grow" /></Grid>
  </Button>
{:else if props.look === BarLook.DIMMED}
  <Button style:width style:min-width={width} class="slot" automationId={props.automationId} automationName={props.summary} onclick={props.onpick} resources={HOVER_RESOURCES} toolTip={props.summary}>
    <Grid style:width={barWidth} class="plot"><Border style:height class="bar grow dimmed" /></Grid>
  </Button>
{:else}
  <Button style:width style:min-width={width} class="slot" automationId={props.automationId} automationName={props.summary} onclick={props.onpick} resources={HOVER_RESOURCES} toolTip={props.summary}>
    <Grid style:width={barWidth} class="plot"><Border style:height class="bar grow" /></Grid>
  </Button>
{/if}

<style>
  .slot {
    height: 110px;
    padding: 0;
    border-width: 0;
    background-color: transparent;
  }

  .plot {
    height: 110px;
  }

  .bar {
    align-self: flex-end;
    border-radius: 2px;
    background-color: var(--accent-fill-color-default);
  }

  /* The other bars fade back while one is picked */
  .dimmed {
    opacity: 0.35;
    animation: dim 160ms cubic-bezier(0.16, 1, 0.3, 1) both;

    @media (prefers-reduced-motion: reduce) {
      animation: none;
    }
  }

  @keyframes dim {
    from {
      opacity: 1;
    }

    to {
      opacity: 0.35;
    }
  }
</style>
