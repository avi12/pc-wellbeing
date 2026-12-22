<script lang="ts">
  import { KeyboardNavigationMode, XYFocusKeyboardNavigationMode } from "winui-svelte/enums";
  import { automationIdOf } from "#src/ui/shared/automation-id.ts";
  import { BarLook } from "#src/ui/screen-time/chart/bar-look.ts";
  import { BarSize, LABEL_EVERY } from "#src/ui/screen-time/chart/bar-size.ts";
  import ChartBar from "#src/ui/screen-time/chart/ChartBar.svelte";
  import { Grid, StackPanel, TextBlock } from "winui-svelte/components";

  interface Bar {
    /** How full the bar is, from 0 to 1 */
    share: number;
    summary: string;
  }

  interface Props {
    bars: readonly Bar[];
    /** The bar the app list is narrowed to, if any */
    picked: number | null;
    onpick(iBar: number): void;
    /** How wide the bars are, which also sets how many bars each label spans */
    size: BarSize;
    labelOf(iBar: number): string;
    /** What each bar's automation id starts with */
    idPrefix: string;
  }

  const props: Props = $props();
  const labels = $derived(
    props.bars.flatMap((_, iBar) => {
      const isLabeled = iBar % LABEL_EVERY[props.size] === 0;
      return isLabeled ? [props.labelOf(iBar)] : [];
    })
  );

  function lookOf(iBar: number) {
    const isNarrowed = props.picked !== null;
    if (!isNarrowed) {
      return BarLook.PLAIN;
    }

    const isPicked = iBar === props.picked;
    return isPicked ? BarLook.PICKED : BarLook.DIMMED;
  }
</script>

{#snippet chartBar(bar: Bar, iBar: number)}
  <ChartBar
    automationId={automationIdOf({ prefix: props.idPrefix, key: iBar })}
    look={lookOf(iBar)}
    onpick={() => props.onpick(iBar)}
    share={bar.share}
    size={props.size}
    summary={bar.summary}
  />
{/snippet}

<StackPanel>
  <StackPanel class="bars" tabFocusNavigation={KeyboardNavigationMode.Once} xYFocusKeyboardNavigation={XYFocusKeyboardNavigationMode.Enabled}>
    {#each props.bars as bar, iBar (iBar)}
      {#if props.size === BarSize.HOUR}
        <Grid class="hour-slot">{@render chartBar(bar, iBar)}</Grid>
      {:else if props.size === BarSize.NARROW}
        <Grid class="narrow-slot">{@render chartBar(bar, iBar)}</Grid>
      {:else}
        <Grid class="wide-slot">{@render chartBar(bar, iBar)}</Grid>
      {/if}
    {/each}
  </StackPanel>
  <StackPanel class="bars">
    {#each labels as label, iLabel (iLabel)}
      {#if props.size === BarSize.HOUR}
        <TextBlock class="quiet small label hour-label tabular">{label}</TextBlock>
      {:else if props.size === BarSize.NARROW}
        <TextBlock class="quiet small label narrow-label tabular">{label}</TextBlock>
      {:else}
        <TextBlock class="quiet small label wide-label tabular">{label}</TextBlock>
      {/if}
    {/each}
  </StackPanel>
</StackPanel>

<style>
  .bars {
    flex-direction: row;
  }

  .label {
    margin-top: 6px;
  }

  /* The width each bar takes in its row; a label spans LABEL_EVERY bars of its size */
  .hour-slot {
    width: 33px;
  }

  .hour-label {
    width: 198px;
  }

  .narrow-slot {
    width: 25px;
  }

  .narrow-label {
    width: 125px;
  }

  .wide-slot {
    width: 66px;
  }

  .wide-label {
    width: 66px;
  }
</style>
