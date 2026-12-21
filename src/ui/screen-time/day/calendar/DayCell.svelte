<script lang="ts">
  import { shortDuration } from "#src/core/duration.ts";
  import { dayOfMonthLabel } from "#src/ui/text/dates.ts";
  import type { DayKey } from "#src/core/usage/week.ts";
  import { DayLook } from "#src/ui/screen-time/day/calendar/day-look.ts";
  import { Button, StackPanel, TextBlock } from "winui-svelte/components";

  interface Props {
    day: DayKey;
    milliseconds: number;
    look: DayLook;
    isToday: boolean;
    /** Whether it belongs to the month shown, rather than filling its first or last week */
    isInMonth: boolean;
    isEnabled: boolean;
    /** What a screen reader says for it */
    name: string;
    onpick(): void;
  }

  const props: Props = $props();
</script>

{#snippet words()}
  {#if props.isToday}
    <TextBlock class="number today tabular">{dayOfMonthLabel(props.day)}</TextBlock>
  {:else}
    <TextBlock class="number tabular">{dayOfMonthLabel(props.day)}</TextBlock>
  {/if}
  {#if props.milliseconds > 0}
    <TextBlock class="amount tabular">{shortDuration(props.milliseconds)}</TextBlock>
  {/if}
{/snippet}

{#snippet body()}
  {#if props.isInMonth}
    <StackPanel class="cell-body">{@render words()}</StackPanel>
  {:else}
    <StackPanel class="cell-body other-month">{@render words()}</StackPanel>
  {/if}
{/snippet}

{#if props.look === DayLook.PICKED}
  <Button class="cell picked" automationName={props.name} isEnabled={props.isEnabled} onclick={props.onpick}>{@render body()}</Button>
{:else if props.look === DayLook.BUSIEST}
  <Button class="cell busiest" automationName={props.name} isEnabled={props.isEnabled} onclick={props.onpick}>{@render body()}</Button>
{:else}
  <Button class="cell" automationName={props.name} isEnabled={props.isEnabled} onclick={props.onpick}>{@render body()}</Button>
{/if}

<style>
  .cell {
    width: 64px;
    height: 52px;
    padding: 4px;
  }

  .busiest {
    background-color: var(--accent-fill-color-default);
    color: var(--text-on-accent-fill-color-primary);
  }

  .picked {
    border: 2px solid var(--accent-fill-color-default);
  }

  .cell-body {
    gap: 2px;
    min-height: 36px;
  }

  .other-month {
    opacity: 0.45;
  }

  .number {
    text-align: center;
  }

  .today {
    font-weight: 700;
  }

  .amount {
    font-size: 11px;
    text-align: center;
  }
</style>
