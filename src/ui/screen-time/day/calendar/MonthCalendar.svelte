<script lang="ts">
  import { shortDuration } from "#src/core/duration.ts";
  import { YEARS_PER_BLOCK } from "#src/core/usage/calendar/totals.ts";
  import { addMonths, monthStartOf } from "#src/core/usage/calendar/month.ts";
  import { MONTHS_PER_YEAR } from "#src/core/usage/span/period.ts";
  import { plainDateOf } from "#src/core/usage/week.ts";
  import type { DayKey } from "#src/core/usage/week.ts";
  import CalendarHeader from "#src/ui/screen-time/day/calendar/CalendarHeader.svelte";
  import CalendarLegend from "#src/ui/screen-time/day/calendar/CalendarLegend.svelte";
  import { dayCellsOf, monthCellsOf, yearCellsOf } from "#src/ui/screen-time/day/calendar/calendar-cells.ts";
  import { CalendarMode, Slide } from "#src/ui/screen-time/day/calendar/calendar-mode.ts";
  import DayGrid from "#src/ui/screen-time/day/calendar/DayGrid.svelte";
  import PickerGrid from "#src/ui/screen-time/day/calendar/PickerGrid.svelte";
  import IconText from "#src/ui/shared/IconText.svelte";
  import { dateLabel, monthLabel, shortDateLabel, TODAY_LABEL, yearNumberLabel } from "#src/ui/text/dates.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, ViewState } from "#src/ui/view.ts";
  import { Button, Flyout, FontIcon, Grid, StackPanel, TextBlock } from "winui-svelte/components";

  interface Props {
    view: ViewState;
    /** The day the page shows */
    day: DayKey;
    act: Act;
    select(day: DayKey): void;
  }

  const props: Props = $props();
  let isOpen = $state(false);
  let mode = $state<CalendarMode>(CalendarMode.DAYS);
  let slide = $state<Slide>(Slide.NONE);

  const month = $derived(props.view.month);
  const picker = $derived(props.view.yearPicker);
  const firstYear = $derived(plainDateOf(props.view.firstDay).year);
  const thisYear = $derived(plainDateOf(props.view.today).year);
  const busiest = $derived(month.days.find(({ day }) => day === month.busiest));
  /** Tells views apart, so each new one slides in */
  const viewKey = $derived.by(() => {
    if (mode === CalendarMode.YEARS) {
      return `${mode} ${picker.blockStart}`;
    }

    if (mode === CalendarMode.MONTHS) {
      return `${mode} ${picker.year}`;
    }

    return `${mode} ${month.start}`;
  });

  function blockLabel(blockStart: number) {
    return `${yearNumberLabel(blockStart)} – ${yearNumberLabel(blockStart + YEARS_PER_BLOCK - 1)}`;
  }

  function stepMonth(count: number) {
    return addMonths({
      monthStart: month.start,
      count
    });
  }

  const steps = $derived.by(() => {
    if (mode === CalendarMode.YEARS) {
      return {
        title: blockLabel(picker.blockStart),
        zoomLabel: null,
        previousLabel: blockLabel(picker.blockStart - YEARS_PER_BLOCK),
        nextLabel: blockLabel(picker.blockStart + YEARS_PER_BLOCK),
        canGoBack: picker.blockStart > firstYear,
        canGoOn: picker.blockStart + YEARS_PER_BLOCK <= thisYear
      };
    }

    if (mode === CalendarMode.MONTHS) {
      return {
        title: yearNumberLabel(picker.year),
        zoomLabel: blockLabel(picker.blockStart),
        previousLabel: yearNumberLabel(picker.year - 1),
        nextLabel: yearNumberLabel(picker.year + 1),
        canGoBack: picker.year > firstYear,
        canGoOn: picker.year < thisYear
      };
    }

    return {
      title: monthLabel(month.start),
      zoomLabel: yearNumberLabel(plainDateOf(month.start).year),
      previousLabel: monthLabel(stepMonth(-1)),
      nextLabel: monthLabel(stepMonth(1)),
      canGoBack: month.start > monthStartOf(props.view.firstDay),
      canGoOn: month.start < monthStartOf(props.view.today)
    };
  });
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
      onpick: pickMonth
    })
  );
  const yearCells = $derived(
    yearCellsOf({
      picker,
      shownMonth: month.start,
      today: props.view.today,
      onpick: pickYear
    })
  );
  const legend = $derived.by(() => {
    if (mode === CalendarMode.YEARS) {
      return {
        longest: Math.max(0, ...picker.years),
        currentLabel: "This year"
      };
    }

    if (mode === CalendarMode.MONTHS) {
      return {
        longest: Math.max(0, ...picker.months),
        currentLabel: "This month"
      };
    }

    return {
      longest: busiest?.milliseconds ?? 0,
      currentLabel: TODAY_LABEL
    };
  });

  function showMonth(monthStart: DayKey) {
    return props.act({
      kind: ActionKind.SHOW_MONTH,
      monthStart
    });
  }

  /** The pickers show the year of the calendar's month, so another year is another month: the same one, or the last one there is */
  function showYear(year: number) {
    const sameMonth = addMonths({
      monthStart: month.start,
      count: (year - picker.year) * MONTHS_PER_YEAR
    });
    const thisMonth = monthStartOf(props.view.today);
    const isAhead = sameMonth > thisMonth;
    return showMonth(isAhead ? thisMonth : sameMonth);
  }

  function step(count: number) {
    const isForward = count > 0;
    slide = isForward ? Slide.FROM_RIGHT : Slide.FROM_LEFT;

    if (mode === CalendarMode.YEARS) {
      void showYear(picker.year + count * YEARS_PER_BLOCK);
      return;
    }

    if (mode === CalendarMode.MONTHS) {
      void showYear(picker.year + count);
      return;
    }

    void showMonth(stepMonth(count));
  }

  function zoomOut() {
    slide = Slide.NONE;
    const isDays = mode === CalendarMode.DAYS;
    mode = isDays ? CalendarMode.MONTHS : CalendarMode.YEARS;
  }

  function pickDay(day: DayKey) {
    isOpen = false;
    props.select(day);
  }

  function pickMonth(monthStart: DayKey) {
    slide = Slide.NONE;
    mode = CalendarMode.DAYS;
    void showMonth(monthStart);
  }

  function pickYear(year: number) {
    slide = Slide.NONE;
    mode = CalendarMode.MONTHS;
    void showYear(year);
  }
</script>

{#snippet content()}
  {#if mode === CalendarMode.YEARS}
    <PickerGrid cells={yearCells} idPrefix="calendar-year" />
  {:else if mode === CalendarMode.MONTHS}
    <PickerGrid cells={monthCells} idPrefix="calendar-month" />
  {:else}
    <DayGrid cells={dayCells} days={month.days.map(({ day }) => day)} />
  {/if}
{/snippet}

<Button
  class="tabular" automationId="pick-day" onclick={() => {
    mode = CalendarMode.DAYS;
    slide = Slide.NONE;
    isOpen = true;
  }}>
  <StackPanel class="opener">
    <TextBlock class="tabular">{shortDateLabel(props.day)}</TextBlock>
    <FontIcon class="opener-icon" glyph="Calendar" />
  </StackPanel>
  {#snippet flyout()}
    <!-- Drawn inside the window: as its own window the popup got a pale halo round it -->
    <Flyout placement="BottomEdgeAlignedRight" shouldConstrainToRootBounds={true} bind:open={isOpen}>
      <StackPanel class="calendar">
        <CalendarHeader {...steps} onstep={step} onzoom={zoomOut} />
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
        <CalendarLegend currentLabel={legend.currentLabel} longest={legend.longest} />
        {#if busiest && mode === CalendarMode.DAYS}
          <IconText glyph="FavoriteStarFill" isQuiet text={`Most time: ${dateLabel(busiest.day)}, ${shortDuration(busiest.milliseconds)}`} />
        {/if}
      </StackPanel>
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

  .calendar {
    gap: 12px;
    width: 332px;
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
</style>
