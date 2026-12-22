<script lang="ts">
  import { BarLook } from "#src/ui/screen-time/chart/bar-look.ts";
  import { BarSize } from "#src/ui/screen-time/chart/bar-size.ts";
  import { SUBTLE_HOVER } from "#src/ui/shared/hover.ts";
  import { Border, Button, Grid } from "winui-svelte/components";

  const PLOT_HEIGHT = 110;
  const MIN_BAR_HEIGHT = 2;

  interface Props {
    /** How full the bar is, from 0 to 1 */
    share: number;
    /** What the bar says, in its tooltip and to screen readers */
    summary: string;
    look: BarLook;
    /** How wide the bar is drawn; the slot's width is its chart's */
    size: BarSize;
    automationId: string;
    onpick(): void;
  }

  const props: Props = $props();
  const isUnused = $derived(props.share === 0);
  const isDimmed = $derived(props.look === BarLook.DIMMED);
  const height = $derived(`${Math.max(Math.round(props.share * PLOT_HEIGHT), MIN_BAR_HEIGHT)}px`);
</script>

{#snippet fill(isDimmed: boolean)}
  {#if isDimmed}
    <Border style:height class="bar grow dimmed" />
  {:else}
    <Border style:height class="bar grow" />
  {/if}
{/snippet}

{#snippet plot(isDimmed: boolean)}
  {#if props.size === BarSize.HOUR}
    <Grid class="plot hour">{@render fill(isDimmed)}</Grid>
  {:else if props.size === BarSize.NARROW}
    <Grid class="plot narrow">{@render fill(isDimmed)}</Grid>
  {:else}
    <Grid class="plot wide">{@render fill(isDimmed)}</Grid>
  {/if}
{/snippet}

{#if isUnused}
  <Grid class="slot" automationId={props.automationId} automationName={props.summary} />
{:else if props.look === BarLook.PICKED}
  <Button class="slot" automationId={props.automationId} automationName="{props.summary}, showing its apps" onclick={props.onpick} resources={SUBTLE_HOVER} toolTip={props.summary}>
    {@render plot(false)}
  </Button>
{:else}
  <Button class="slot" automationId={props.automationId} automationName={props.summary} onclick={props.onpick} resources={SUBTLE_HOVER} toolTip={props.summary}>
    {@render plot(isDimmed)}
  </Button>
{/if}

<style>
  /* The slot fills the width its chart gives it */
  .slot {
    justify-self: stretch;
    height: 110px;
    padding: 0;
    border-width: 0;
    background-color: transparent;
  }

  .plot {
    height: 110px;
  }

  .hour {
    width: 22px;
  }

  .narrow {
    width: 16px;
  }

  .wide {
    width: 40px;
  }

  .bar {
    align-self: flex-end;
    border-radius: 2px;
    background-color: var(--accent-fill-color-default);
  }
</style>
