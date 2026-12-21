<script lang="ts">
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { FigureId } from "#src/ui/screen-time/automation-ids.ts";
  import { shortDuration } from "#src/core/duration.ts";
  import { SPANS } from "#src/core/usage/span/spans.ts";
  import Figure from "#src/ui/screen-time/figures/Figure.svelte";
  import type { ScreenTimeView } from "#src/ui/view.ts";
  import { StackPanel } from "winui-svelte/components";

  interface Props {
    screenTime: ScreenTimeView;
  }

  const props: Props = $props();
  const screenTime = $derived(props.screenTime);
  const changes = $derived(screenTime.changes);
  const hasAverage = $derived(SPANS[screenTime.period.span].hasAverage);
</script>

<StackPanel class="figures">
  <Figure
    automationId={FigureId.SCREEN_TIME}
    change={changes?.milliseconds ?? null}
    glyph={Glyph.SCREEN_TIME}
    isCurrent={screenTime.isCurrent}
    isTime
    label="screen time"
    period={screenTime.period}
    value={shortDuration(screenTime.figures.milliseconds)}
  />
  {#if hasAverage}
    <Figure
      automationId={FigureId.AVERAGE}
      change={changes?.average ?? null}
      glyph={Glyph.AVERAGE}
      isCurrent={screenTime.isCurrent}
      isTime
      label="a day on average"
      period={screenTime.period}
      value={shortDuration(screenTime.figures.average)}
    />
  {/if}
  <Figure
    automationId={FigureId.UNLOCKS}
    change={changes?.unlocks ?? null}
    glyph={Glyph.UNLOCKS}
    isCurrent={screenTime.isCurrent}
    isTime={false}
    label="unlocks"
    period={screenTime.period}
    value={String(screenTime.figures.unlocks)}
  />
  <Figure
    automationId={FigureId.NOTIFICATIONS}
    change={changes?.notifications ?? null}
    glyph={Glyph.NOTIFICATIONS}
    isCurrent={screenTime.isCurrent}
    isTime={false}
    label="notifications"
    period={screenTime.period}
    value={String(screenTime.figures.notifications)}
  />
</StackPanel>

<style>
  .figures {
    flex-direction: row;
    gap: 40px;
  }
</style>
