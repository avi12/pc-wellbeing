<script lang="ts">
  import { KeyboardNavigationMode, XYFocusKeyboardNavigationMode } from "winui-svelte/enums";
  import { automationIdOf } from "#src/ui/shared/automation-id.ts";
  import { BarLook } from "#src/ui/screen-time/chart/bar-look.ts";
  import ChartBar from "#src/ui/screen-time/chart/ChartBar.svelte";
  import { StackPanel, TextBlock } from "winui-svelte/components";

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
    /** The width each bar takes, and the width of the bar drawn in it */
    width: number;
    barWidth: number;
    /** A label under every `labelEvery` bars, from the first */
    labelOf(iBar: number): string;
    labelEvery: number;
    /** What each bar's automation id starts with */
    idPrefix: string;
  }

  const props: Props = $props();
  const labels = $derived(
    props.bars.flatMap((_, iBar) => {
      const isLabeled = iBar % props.labelEvery === 0;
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

<StackPanel>
  <StackPanel class="bars" tabFocusNavigation={KeyboardNavigationMode.Once} xYFocusKeyboardNavigation={XYFocusKeyboardNavigationMode.Enabled}>
    {#each props.bars as bar, iBar (iBar)}
      <ChartBar
        automationId={automationIdOf({ prefix: props.idPrefix, key: iBar })}
        barWidth={props.barWidth}
        look={lookOf(iBar)}
        onpick={() => props.onpick(iBar)}
        share={bar.share}
        summary={bar.summary}
        width={props.width}
      />
    {/each}
  </StackPanel>
  <StackPanel class="bars">
    {#each labels as label, iLabel (iLabel)}
      <TextBlock style:width="{props.width * props.labelEvery}px" class="quiet small label tabular">{label}</TextBlock>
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
</style>
