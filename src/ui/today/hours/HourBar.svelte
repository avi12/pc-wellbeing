<script lang="ts">
  import { HOUR_MS } from "#src/core/duration.ts";
  import { usageLabel } from "#src/ui/text/amounts.ts";
  import { hourSpanLabel } from "#src/ui/today/hours/clock-hour.ts";
  import type { ClockHour } from "#src/ui/today/hours/clock-hour.ts";
  import { HourLook } from "#src/ui/today/hours/hour-look.ts";
  import { Border, Button, Grid } from "winui-svelte/components";

  const PLOT_HEIGHT = 110;
  // A neutral grey at low alpha reads on both themes
  const HOVER_RESOURCES = {
    "--button-background-pointer-over": "rgba(128, 128, 128, 0.22)",
    "--button-background-pressed": "rgba(128, 128, 128, 0.32)"
  };
  const MIN_BAR_HEIGHT = 2;

  interface Props {
    hour: ClockHour;
    /** Milliseconds of use in the hour */
    milliseconds: number;
    look: HourLook;
    onpick(hour: ClockHour): void;
  }

  const props: Props = $props();
  const isUnused = $derived(props.milliseconds === 0);
  const summary = $derived(
    usageLabel({
      name: hourSpanLabel(props.hour),
      milliseconds: props.milliseconds
    })
  );
  const pickedSummary = $derived(`${summary}, showing its apps`);
  // A bar is an hour, so a full one is an hour of use and every day has the same scale
  const height = $derived(`${Math.max(Math.round((props.milliseconds / HOUR_MS) * PLOT_HEIGHT), MIN_BAR_HEIGHT)}px`);
</script>

{#if isUnused}
  <Grid class="hour" automationName={summary} />
{:else if props.look === HourLook.PICKED}
  <Button class="hour" automationName={pickedSummary} onclick={() => props.onpick(props.hour)} resources={HOVER_RESOURCES} toolTip={summary}>
    <Grid class="plot"><Border style:height class="bar grow" /></Grid>
  </Button>
{:else if props.look === HourLook.DIMMED}
  <Button class="hour" automationName={summary} onclick={() => props.onpick(props.hour)} resources={HOVER_RESOURCES} toolTip={summary}>
    <Grid class="plot"><Border style:height class="bar grow dimmed" /></Grid>
  </Button>
{:else}
  <Button class="hour" automationName={summary} onclick={() => props.onpick(props.hour)} resources={HOVER_RESOURCES} toolTip={summary}>
    <Grid class="plot"><Border style:height class="bar grow" /></Grid>
  </Button>
{/if}

<style>
  .hour {
    width: 33px;
    min-width: 33px;
    height: 110px;
    padding: 0;
    border-width: 0;
    background-color: transparent;
  }

  .plot {
    width: 22px;
    height: 110px;
  }

  .bar {
    align-self: flex-end;
    width: 22px;
    border-radius: 2px;
    background-color: var(--accent-fill-color-default);
  }

  /* The other hours fade back while one is picked */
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
