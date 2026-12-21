<script lang="ts">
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
    automationId="screen-time"
    change={changes?.milliseconds ?? null}
    glyph="Clock"
    isCurrent={screenTime.isCurrent}
    isTime
    label="screen time"
    period={screenTime.period}
    value={shortDuration(screenTime.figures.milliseconds)}
  />
  {#if hasAverage}
    <Figure
      automationId="average"
      change={changes?.average ?? null}
      glyph="Calendar"
      isCurrent={screenTime.isCurrent}
      isTime
      label="a day on average"
      period={screenTime.period}
      value={shortDuration(screenTime.figures.average)}
    />
  {/if}
  <Figure
    automationId="unlocks"
    change={changes?.unlocks ?? null}
    glyph="Unlock"
    isCurrent={screenTime.isCurrent}
    isTime={false}
    label="unlocks"
    period={screenTime.period}
    value={String(screenTime.figures.unlocks)}
  />
  <Figure
    automationId="notifications"
    change={changes?.notifications ?? null}
    glyph="Ringer"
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
