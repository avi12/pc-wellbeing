<script lang="ts">
  import { AutomationHeadingLevel, LivePriority } from "winui-svelte/enums";
  import { liveRegion } from "winui-svelte/accessibility";
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { automationIdOf } from "#src/ui/shared/automation-id.ts";
  import { ScreenTimeId, ScreenTimeIdPrefix } from "#src/ui/screen-time/automation-ids.ts";
  import { BROWSABLE_SPANS, hasExtra, Span, SpanExtra } from "#src/core/usage/span/spans.ts";
  import type { DayKey } from "#src/core/usage/week.ts";
  import MonthCalendar from "#src/ui/screen-time/day/calendar/MonthCalendar.svelte";
  import IconText from "#src/ui/shared/IconText.svelte";
  import { currentLabel, nextLabel, periodLabel, periodTitle, previousLabel, spanName } from "#src/ui/text/periods.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, ViewState } from "#src/ui/view.ts";
  import { unboxed } from "winui-svelte";
  import { Button, Grid, SelectorBar, SelectorBarItem, StackPanel, TextBlock } from "winui-svelte/components";

  interface Props {
    view: ViewState;
    act: Act;
  }

  const props: Props = $props();
  const screenTime = $derived(props.view.screenTime);
  const period = $derived(screenTime.period);
  const previousWords = $derived(
                          previousLabel({
    span: period.span,
    isCurrent: screenTime.isCurrent
  })
                        );
  const currentWords = $derived(currentLabel(period.span));
  const nextWords = $derived(nextLabel(period.span));
  const hasCalendar = $derived(
    hasExtra({
      span: period.span,
      extra: SpanExtra.CALENDAR
    })
  );

  function show({ span, day }: { span: Span; day: DayKey }) {
    return props.act({
      kind: ActionKind.SHOW_PERIOD,
      span,
      day
    });
  }

  function showDay(day: DayKey) {
    return show({
      span: Span.DAY,
      day
    });
  }

  /** Shows the picked span around the day on screen */
  function pickSpan(tag: unknown) {
    const span = BROWSABLE_SPANS.find(value => value === tag);
    const isNewSpan = span !== undefined && span !== period.span;
    if (!isNewSpan) {
      return;
    }

    void show({
      span,
      day: screenTime.anchor
    });
  }
</script>

<Grid class="header">
  <TextBlock class="page-title" {@attach liveRegion({ priority: LivePriority.POLITE })} automationHeadingLevel={AutomationHeadingLevel.Level1} automationId={ScreenTimeId.PERIOD}>{periodTitle({
    period,
    today: props.view.today,
    isCurrent: screenTime.isCurrent
  })}</TextBlock>
  <StackPanel class="steps">
    <Button
      automationHelpText={periodLabel(screenTime.previous)}
      automationId={ScreenTimeId.PREVIOUS_PERIOD}
      automationName={previousWords}
      isEnabled={screenTime.canGoBack}
      onclick={() => {
        if (screenTime.canGoBack) {
          void show({
            span: period.span,
            day: screenTime.previous.first
          });
        }
      }}
      toolTip={periodLabel(screenTime.previous)}
    >
      <IconText glyph={Glyph.STEP_BACK}>{previousWords}</IconText>
    </Button>
    <Button
      automationId={ScreenTimeId.CURRENT_PERIOD}
      automationName={currentWords}
      isEnabled={!screenTime.isCurrent}
      onclick={() => {
        if (!screenTime.isCurrent) {
          void show({
            span: period.span,
            day: props.view.today
          });
        }
      }}
    >
      <IconText glyph={Glyph.CURRENT_PERIOD}>{currentWords}</IconText>
    </Button>
    <Button
      automationHelpText={periodLabel(screenTime.next)}
      automationId={ScreenTimeId.NEXT_PERIOD}
      automationName={nextWords}
      isEnabled={screenTime.canGoOn}
      onclick={() => {
        if (screenTime.canGoOn) {
          void show({
            span: period.span,
            day: screenTime.next.first
          });
        }
      }}
      toolTip={periodLabel(screenTime.next)}
    >
      <IconText glyph={Glyph.STEP_ON}>{nextWords}</IconText>
    </Button>
    {#if hasCalendar}
      <MonthCalendar act={props.act} day={period.first} select={showDay} view={props.view} />
    {/if}
  </StackPanel>
  <SelectorBar class="spans" automationId={ScreenTimeId.SPAN} onselectionchanged={sender => pickSpan(unboxed(sender.selectedItem?.tag))}>
    {#snippet items()}
      {#each BROWSABLE_SPANS as span (span)}
        <SelectorBarItem automationId={automationIdOf({ prefix: ScreenTimeIdPrefix.SPAN, key: span })} isSelected={span === period.span} tag={span} text={spanName(span)} />
      {/each}
    {/snippet}
  </SelectorBar>
</Grid>

<style>
  /* The title on its own line; under it the span switch on the left and the steps on the right */
  .header {
    grid-template-rows: auto auto;
    grid-template-columns: 1fr auto;
    row-gap: 8px;
  }

  .page-title {
    grid-column: 1 / span 2;
  }

  .steps {
    flex-direction: row;
    grid-row: 2;
    grid-column: 2;
    gap: 8px;
    align-self: center;
  }

  .spans {
    grid-row: 2;
    grid-column: 1;
    align-self: center;
    justify-self: start;
  }
</style>
