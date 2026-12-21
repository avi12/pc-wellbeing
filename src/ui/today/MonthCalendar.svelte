<script lang="ts">
  import { shortDuration } from "#src/core/duration.ts";
  import { addMonths, monthStartOf } from "#src/core/usage/month.ts";
  import { DAYS_PER_WEEK } from "#src/core/usage/week.ts";
  import type { DayKey } from "#src/core/usage/week.ts";
  import IconText from "#src/ui/shared/IconText.svelte";
  import DayCell from "#src/ui/today/DayCell.svelte";
  import { DayLook } from "#src/ui/today/day-look.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, ViewState } from "#src/ui/view.ts";
  import { dateLabel, monthLabel, shortDateLabel, weekdayLabel } from "#src/ui/words.ts";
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

  const month = $derived(props.view.month);
  const busiest = $derived(month.days.find(({ day }) => day === month.busiest));
  const weekdays = $derived(month.days.slice(0, DAYS_PER_WEEK).map(({ day }) => weekdayLabel(day)));
  const canGoBack = $derived(month.start > monthStartOf(props.view.firstDay));
  const canGoOn = $derived(month.start < monthStartOf(props.view.today));

  function showMonth(count: number) {
    return props.act({
      kind: ActionKind.SHOW_MONTH,
      monthStart: addMonths({
        monthStart: month.start,
        count
      })
    });
  }

  function pick(day: DayKey) {
    isOpen = false;
    props.select(day);
  }

  function lookOf(day: DayKey) {
    if (day === props.day) {
      return DayLook.PICKED;
    }

    return day === month.busiest ? DayLook.BUSIEST : DayLook.PLAIN;
  }

  /** What a day's cell says to a screen reader */
  function cellName({ day, milliseconds }: { day: DayKey; milliseconds: number }) {
    const isBusiest = day === month.busiest;
    const time = milliseconds === 0 ? "no use" : shortDuration(milliseconds);
    return `${dateLabel(day)}: ${time}${isBusiest ? ", the most this month" : ""}`;
  }
</script>

<Button
  class="tabular" automationId="pick-day" onclick={() => {
    isOpen = true;
  }}>
  <StackPanel class="opener">
    <TextBlock class="tabular">{shortDateLabel(props.day)}</TextBlock>
    <FontIcon class="opener-icon" glyph="Calendar" />
  </StackPanel>
  {#snippet flyout()}
    <Flyout bind:open={isOpen}>
      <StackPanel class="calendar">
        <Grid class="month-row">
          <TextBlock class="month-title">{monthLabel(month.start)}</TextBlock>
          <StackPanel class="month-steps">
            <Button automationId="previous-month" automationName="Previous month" isEnabled={canGoBack} onclick={() => showMonth(-1)}><FontIcon class="step-icon" glyph="ChevronLeft" /></Button>
            <Button automationId="next-month" automationName="Next month" isEnabled={canGoOn} onclick={() => showMonth(1)}><FontIcon class="step-icon" glyph="ChevronRight" /></Button>
          </StackPanel>
        </Grid>
        <Grid class="days">
          {#each weekdays as weekday, i (i)}
            <TextBlock style:grid-column={i + 1} class="weekday">{weekday}</TextBlock>
          {/each}
          {#each month.days as cell, i (cell.day)}
            <Grid style:grid-column={(i % DAYS_PER_WEEK) + 1} style:grid-row={Math.floor(i / DAYS_PER_WEEK) + 2}>
              <DayCell
                name={cellName(cell)}
                day={cell.day}
                isEnabled={cell.day >= props.view.firstDay && cell.day <= props.view.today}
                isInMonth={monthStartOf(cell.day) === month.start}
                isToday={cell.day === props.view.today}
                look={lookOf(cell.day)}
                milliseconds={cell.milliseconds}
                onpick={() => pick(cell.day)}
              />
            </Grid>
          {/each}
        </Grid>
        {#if busiest}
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
  }

  .month-row {
    grid-template-columns: 1fr auto;
  }

  .month-title {
    align-self: center;
    font-size: 20px;
  }

  .month-steps {
    flex-direction: row;
    grid-column: 2;
    gap: 4px;
  }

  .step-icon {
    font-size: 12px;
  }

  .days {
    grid-template-columns: repeat(7, 64px);
    row-gap: 4px;
    column-gap: 4px;
  }

  .weekday {
    color: var(--text-fill-color-secondary);
    font-size: 12px;
    text-align: center;
  }
</style>
