<script lang="ts">
  import { pickDayLabel } from "#src/ui/text/calendar-words.ts";
  import { FlyoutPlacementMode } from "winui-svelte/enums";
  import { shortDuration } from "#src/core/duration.ts";
  import type { DayKey } from "#src/core/usage/week.ts";
  import CalendarHeader from "#src/ui/screen-time/day/calendar/CalendarHeader.svelte";
  import CalendarLegend from "#src/ui/screen-time/day/calendar/heat/CalendarLegend.svelte";
  import { dayCellsOf, monthCellsOf, yearCellsOf } from "#src/ui/screen-time/day/calendar/calendar-cells.ts";
  import { CalendarId, CalendarIdPrefix, CalendarMode, Slide } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
  import { CALENDAR_MODES, monthOfYear } from "#src/ui/screen-time/day/calendar/calendar-modes.ts";
  import type { CalendarShown } from "#src/ui/screen-time/day/calendar/calendar-modes.ts";
  import DayGrid from "#src/ui/screen-time/day/calendar/DayGrid.svelte";
  import PickerGrid from "#src/ui/screen-time/day/calendar/PickerGrid.svelte";
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import IconText from "#src/ui/shared/controls/IconText.svelte";
  import { dateLabel, shortDateLabel } from "#src/ui/text/dates.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, ViewState } from "#src/ui/view.ts";
  import type { Snippet } from "svelte";
  import { Button, Flyout, FontIcon, Grid, StackPanel, TextBlock } from "winui-svelte/components";

  interface Props {
    view: ViewState;
    /** The day the page shows */
    day: DayKey;
    act: Act;
    select(day: DayKey): void;
  }

  /** How long after the opener the flyout's cells are built: past the day's first layout, well before a click */
  const CELLS_DELAY_MS = 50;

  const props: Props = $props();
  let isOpen = $state(false);
  /** Whether the flyout's cells exist: they are built just after the opener, so a switch to a day lays out without them */
  let isBuilt = $state(false);
  let mode = $state<CalendarMode>(CalendarMode.DAYS);
  let slide = $state<Slide>(Slide.NONE);

  /** What each mode draws */
  const GRIDS = {
    [CalendarMode.DAYS]: daysGrid,
    [CalendarMode.MONTHS]: monthsGrid,
    [CalendarMode.YEARS]: yearsGrid
  } satisfies Record<CalendarMode, Snippet>;

  const month = $derived(props.view.month);
  const picker = $derived(props.view.yearPicker);
  const shown = $derived<CalendarShown>({
    month,
    picker,
    firstDay: props.view.firstDay,
    today: props.view.today
  });
  const details = $derived(CALENDAR_MODES[mode]);
  const busiest = $derived(month.days.find(({ day }) => day === month.busiest));
  /** Tells views apart, so each new one slides in */
  const viewKey = $derived(`${mode} ${details.key(shown)}`);
  const { title, ...steps } = $derived(details.steps(shown));
  const dayCells = $derived(
    dayCellsOf({
      month,
      selected: props.day,
      today: props.view.today,
      onpick: pickDay
    })
  );
  const monthCells = $derived(
    monthCellsOf({
      picker,
      shownMonth: month.start,
      today: props.view.today,
      onpick: monthStart => zoomIn(monthStart)
    })
  );
  const yearCells = $derived(
    yearCellsOf({
      picker,
      shownMonth: month.start,
      today: props.view.today,
      onpick: year =>
        zoomIn(
          monthOfYear({
            shown,
            year
          })
        )
    })
  );
  const hasBusiest = $derived(busiest !== undefined && details.hasBusiest);

  $effect(() => {
    const timer = setTimeout(() => {
      isBuilt = true;
    }, CELLS_DELAY_MS);
    return () => clearTimeout(timer);
  });

  function showMonth(monthStart: DayKey) {
    return props.act({
      kind: ActionKind.SHOW_MONTH,
      monthStart
    });
  }

  function step(count: number) {
    const isForward = count > 0;
    slide = isForward ? Slide.FROM_RIGHT : Slide.FROM_LEFT;
    void showMonth(
      details.stepTo({
        shown,
        count
      })
    );
  }

  function zoomOut() {
    slide = Slide.NONE;
    mode = details.zoomOut ?? mode;
  }

  function pickDay(day: DayKey) {
    isOpen = false;
    props.select(day);
  }

  /** Shows the month a picked month or year leads to, one mode further in */
  function zoomIn(monthStart: DayKey) {
    slide = Slide.NONE;
    mode = details.zoomIn ?? mode;
    void showMonth(monthStart);
  }
</script>

{#snippet daysGrid()}
  <DayGrid cells={dayCells} days={month.days.map(({ day }) => day)} />
{/snippet}

{#snippet monthsGrid()}
  <PickerGrid cells={monthCells} idPrefix={CalendarIdPrefix.MONTH} />
{/snippet}

{#snippet yearsGrid()}
  <PickerGrid cells={yearCells} idPrefix={CalendarIdPrefix.YEAR} />
{/snippet}

{#snippet content()}
  {@render GRIDS[mode]()}
{/snippet}

<Button
  class="tabular" automationId={CalendarId.PICK_DAY} automationName={pickDayLabel(shortDateLabel(props.day))} onclick={() => {
    mode = CalendarMode.DAYS;
    slide = Slide.NONE;
    isBuilt = true;
    isOpen = true;
  }}>
  <StackPanel class="opener">
    <TextBlock class="tabular">{shortDateLabel(props.day)}</TextBlock>
    <FontIcon class="opener-icon" glyph={Glyph.CALENDAR} />
  </StackPanel>
  {#snippet flyout()}
    <!-- The frame carries the boundary, see .calendar-frame -->
    <Flyout flyoutPresenterStyle="calendar-frame" placement={FlyoutPlacementMode.BottomEdgeAlignedRight} bind:open={isOpen}>
      {#if isBuilt}
        <StackPanel class="calendar">
          <CalendarHeader {...steps} onstep={step} onzoom={zoomOut} {title}>{title}</CalendarHeader>
          <Grid class="body">
            {#key viewKey}
              {#if slide === Slide.FROM_RIGHT}
                <Grid class="from-right">{@render content()}</Grid>
              {:else if slide === Slide.FROM_LEFT}
                <Grid class="from-left">{@render content()}</Grid>
              {:else}
                <Grid class="enter">{@render content()}</Grid>
              {/if}
            {/key}
          </Grid>
          <CalendarLegend currentLabel={details.currentLabel} longest={details.longest(shown)} />
          {#if busiest && hasBusiest}
            <IconText glyph={Glyph.BUSIEST} isQuiet>Most time: {dateLabel(busiest.day)}, {shortDuration(busiest.milliseconds)}</IconText>
          {/if}
        </StackPanel>
      {/if}
    </Flyout>
  {/snippet}
</Button>

<style>
  .opener {
    flex-direction: row;
    gap: 12px;
  }

  .opener-icon {
    align-self: center;
    font-size: 14px;
  }

  /* Translucent: a light tint over a blur of the page behind, in place of the frame's own acrylic */
  .calendar {
    gap: 12px;
    width: 364px;
    padding: 16px;
    border-radius: 8px;
    background-color: var(--layer-fill-color-default);
    backdrop-filter: blur(24px) saturate(150%);
  }

  /* A step slides the new view in from the side it went to */
  .from-right {
    animation: from-right 150ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .from-left {
    animation: from-left 150ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  @keyframes from-right {
    from {
      opacity: 0;
      translate: 16px 0;
    }

    to {
      opacity: 1;
      translate: 0 0;
    }
  }

  @keyframes from-left {
    from {
      opacity: 0;
      translate: -16px 0;
    }

    to {
      opacity: 1;
      translate: 0 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .from-right,
    .from-left {
      animation: none;
    }
  }

  /* The flyout's frame casts no shadow: on HDR screens it showed as a pale glow round the calendar */

  /* Without the shadow the frame's edge carries the boundary; the panel inside draws the translucent fill */
  .calendar-frame {
    padding: 0;
    border: 1px solid var(--control-strong-stroke-color-default);
    background-color: transparent;
    box-shadow: none;
  }
</style>
