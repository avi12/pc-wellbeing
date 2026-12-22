<script lang="ts">
  import { automationIdOf } from "#src/ui/shared/automation-id.ts";
  import { AppRowIdPrefix } from "#src/ui/apps/automation-ids.ts";
  import { Category } from "#src/core/categories/category.ts";
  import { categoryLabel } from "#src/ui/text/kinds/category-words.ts";
  import { MINUTE_MS, shortDuration } from "#src/core/duration.ts";
  import { appRulesSchema } from "#src/core/limits/app-rules.ts";
  import type { AppRuleChanges, AppRules } from "#src/core/limits/app-rules.ts";
  import { z } from "#src/core/zod.ts";
  import AppIcon from "#src/ui/shared/AppIcon.svelte";
  import { newPickAt } from "#src/ui/shared/pick.ts";
  import type { Arrival } from "#src/ui/shell/pages.ts";
  import { perDayLabel } from "#src/ui/text/amounts.ts";
  import { ActionKind } from "#src/ui/view.ts";
  import { control, focusElement } from "winui-svelte";
  import type { Focusable } from "winui-svelte";
  import type { Act, AppView } from "#src/ui/view.ts";
  import {
    Border,
    CheckBox,
    ComboBox,
    ComboBoxItem,
    Grid,
    StackPanel,
    TextBlock
  } from "winui-svelte/components";

  const CATEGORIES = Object.values(Category);
  const LIMITS = z
    .array(appRulesSchema.shape.limitMinutes)
    .readonly()
    .parse([null, 5, 15, 30, 45, 60, 90, 120, 180, 240]);

  interface Props {
    app: AppView;
    act: Act;
    /** Set when the page was opened on this app: the row comes into view, takes focus and lights up briefly */
    arrival: Arrival | null;
  }

  const props: Props = $props();
  const app = $derived(props.app);

  function limitLabel(minutes: AppRules["limitMinutes"]) {
    const hasTimer = minutes !== null;
    if (!hasTimer) {
      return "No timer";
    }

    return perDayLabel(shortDuration(minutes * MINUTE_MS));
  }

  function pickCategory(iCategory: number) {
    const category = newPickAt({
      options: CATEGORIES,
      iPicked: iCategory,
      current: app.category
    });
    const isNewPick = category !== undefined;
    if (!isNewPick) {
      return;
    }

    void props.act({
      kind: ActionKind.SET_CATEGORY,
      appId: app.id,
      category
    });
  }

  function change(changes: AppRuleChanges) {
    void props.act({
      kind: ActionKind.SET_RULES,
      appId: app.id,
      changes
    });
  }

  function pickLimit(iLimit: number) {
    const limitMinutes = newPickAt({
      options: LIMITS,
      iPicked: iLimit,
      current: app.rules.limitMinutes
    });
    const isNewPick = limitMinutes !== undefined;
    if (!isNewPick) {
      return;
    }

    change({ limitMinutes });
  }

  let categoryBox: Focusable | undefined;
  /** The row's element, once it is in the window */
  let loadedRow = $state.raw<{
    startBringIntoView(): void;
    updateLayout(): void;
  } | null>(null);

  // Brings the row into view and focuses its first control each time the page is opened on it
  $effect(() => {
    const hasArrived = props.arrival !== null && loadedRow !== null;
    if (!hasArrived) {
      return;
    }

    // A page that was out of sight has no layout yet to scroll in
    loadedRow?.updateLayout();
    loadedRow?.startBringIntoView();

    if (categoryBox !== undefined) {
      focusElement({ control: categoryBox });
    }
  });

  const FOCUS_HELP = "Put it away while focus mode is on";
  const REMIND_HELP = "Say every 15 minutes how long you have been in it";
</script>

<Grid
  class="row" onloaded={sender => {
    loadedRow = sender;
  }}>
  {#key props.arrival}
    {#if props.arrival}
      <Border class="arrival"><Border class="arrival-fill" /></Border>
    {/if}
  {/key}
  <AppIcon name={app.name} icon={app.icon} />
  <StackPanel class="names">
    <TextBlock class="name">{app.name}</TextBlock>
    <TextBlock class="quiet small tabular">{shortDuration(app.milliseconds)}</TextBlock>
  </StackPanel>
  <ComboBox
    class="category"
    {@attach control<Focusable>(box => {
      categoryBox = box;
      return () => {
        categoryBox = undefined;
      };
    })}
    automationId={automationIdOf({ prefix: AppRowIdPrefix.CATEGORY, key: app.id })}
    automationName="Category of {app.name}"
    bind:selectedIndex={() => CATEGORIES.indexOf(app.category), pickCategory}
  >
    {#each CATEGORIES as category (category)}
      <ComboBoxItem>{categoryLabel(category)}</ComboBoxItem>
    {/each}
  </ComboBox>
  <ComboBox
    class="limit"
    automationId={automationIdOf({ prefix: AppRowIdPrefix.LIMIT, key: app.id })}
    automationName="Timer of {app.name}"
    bind:selectedIndex={() => LIMITS.indexOf(app.rules.limitMinutes), pickLimit}
  >
    {#each LIMITS as minutes (minutes)}
      <ComboBoxItem>{limitLabel(minutes)}</ComboBoxItem>
    {/each}
  </ComboBox>
  <CheckBox
    class="focus"
    automationHelpText={FOCUS_HELP}
    automationId={automationIdOf({ prefix: AppRowIdPrefix.FOCUS, key: app.id })}
    automationName="Focus: {app.name}"
    toolTip={FOCUS_HELP}
    bind:isChecked={() => app.rules.isDistracting, isChecked => change({ isDistracting: isChecked === true })}
  >
    Focus
  </CheckBox>
  <CheckBox
    class="remind"
    automationHelpText={REMIND_HELP}
    automationId={automationIdOf({ prefix: AppRowIdPrefix.REMIND, key: app.id })}
    automationName="Remind: {app.name}"
    toolTip={REMIND_HELP}
    bind:isChecked={() => app.rules.hasReminders, isChecked => change({ hasReminders: isChecked === true })}
  >
    Remind
  </CheckBox>
</Grid>

<style>
  .row {
    grid-template-columns: auto 1fr auto auto auto auto;
    margin-top: 4px;
    padding: 10px 16px;
    border: 1px solid var(--card-stroke-color-default);
    border-radius: 4px;
    background-color: var(--card-background-fill-color-default);
    column-gap: 12px;
  }

  /* The row the page was opened on: an accent outline and wash that hold, then fade, behind its controls */
  .arrival {
    grid-column: 1 / span 6;
    margin: -10px -16px;
    border: 2px solid var(--accent-fill-color-default);
    border-radius: 4px;
    animation: arrival 2000ms both;

    @media (prefers-reduced-motion: reduce) {
      animation-timing-function: steps(1, end);
    }
  }

  .arrival-fill {
    background-color: var(--accent-fill-color-default);
    opacity: 0.15;
  }

  @keyframes arrival {
    60% {
      opacity: 1;
    }

    100% {
      opacity: 0;
    }
  }

  .names {
    grid-column: 2;
    align-self: center;
  }

  .name {
    text-wrap: nowrap;
    text-overflow: ellipsis;
  }

  /* Each column sets a least width, not a width, so large text grows it instead of being cut off */
  .category {
    grid-column: 3;
    align-self: center;
    min-width: 160px;
  }

  .limit {
    grid-column: 4;
    align-self: center;
    min-width: 140px;
  }

  .focus {
    grid-column: 5;
    align-self: center;
    min-width: 80px;
  }

  .remind {
    grid-column: 6;
    align-self: center;
    min-width: 88px;
  }
</style>
