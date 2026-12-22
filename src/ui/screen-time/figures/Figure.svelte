<script lang="ts">
  import { LivePriority } from "winui-svelte/enums";
  import { liveRegion } from "winui-svelte/accessibility";
  import type { Snippet } from "svelte";
  import { automationIdOf } from "#src/ui/shared/automation-id.ts";
  import { CHANGE_SUFFIX } from "#src/ui/screen-time/automation-ids.ts";
  import { Direction } from "#src/core/insights/signals/change.ts";
  import type { FigureChanges } from "#src/core/usage/span/period-summary.ts";
  import type { Period } from "#src/core/usage/span/period.ts";
  import IconText from "#src/ui/shared/controls/IconText.svelte";
  import { figureChangeOf } from "#src/ui/text/periods.ts";
  import { FontIcon, StackPanel, TextBlock } from "winui-svelte/components";
  import type { FluentGlyphName } from "winui-svelte/components";

  /** The arrow beside a change, by which way it went */
  const DIRECTION_GLYPHS = {
    [Direction.UP]: "Up",
    [Direction.DOWN]: "Down"
  } as const satisfies Record<Direction, FluentGlyphName>;

  interface Props {
    /** The figure as it reads, such as "2h 10m" */
    children: Snippet;
    label: string;
    glyph: FluentGlyphName;
    automationId: string;
    /** Its change against the period before, or null with none to compare with */
    change: FigureChanges[keyof FigureChanges] | null;
    period: Period;
    isCurrent: boolean;
    /** Whether the figure is a time, which a day compares in hours and minutes */
    isTime: boolean;
  }

  const props: Props = $props();
  const changed = $derived.by(() => {
    const { change } = props;
    if (change === null) {
      return null;
    }

    return figureChangeOf({
      change,
      period: props.period,
      isCurrent: props.isCurrent,
      isTime: props.isTime
    });
  });
</script>

<StackPanel class="figure-box">
  <TextBlock class="figure tabular" {@attach liveRegion({ priority: LivePriority.POLITE })} automationId={props.automationId}>{@render props.children()}</TextBlock>
  <IconText glyph={props.glyph} isQuiet>{props.label}</IconText>
  {#if changed}
    <StackPanel class="change" automationId={automationIdOf({ prefix: props.automationId, key: CHANGE_SUFFIX })}>
      {#if changed.direction}
        <FontIcon class="change-icon" glyph={DIRECTION_GLYPHS[changed.direction]} />
      {/if}
      <TextBlock class="small tabular">{changed.label}</TextBlock>
    </StackPanel>
  {/if}
</StackPanel>

<style>
  .figure-box {
    gap: 2px;
  }

  .figure {
    font-weight: 600;
    font-size: 32px;
  }

  .change {
    flex-direction: row;
    gap: 6px;
    margin-top: 4px;
  }

  .change-icon {
    align-self: center;
    font-size: 12px;
  }
</style>
