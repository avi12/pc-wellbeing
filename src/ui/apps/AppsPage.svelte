<script lang="ts">
  import { AutomationHeadingLevel } from "winui-svelte/enums";
  import { Glyph } from "#src/ui/shared/glyphs.ts";
  import { AppsId } from "#src/ui/apps/automation-ids.ts";
  import Switch from "#src/ui/shared/Switch.svelte";
  import IconText from "#src/ui/shared/IconText.svelte";
  import AppRow from "#src/ui/apps/AppRow.svelte";
  import { noMatchLabel, searchApps } from "#src/ui/shared/search/app-search.ts";
  import { Page, PAGE_DETAILS } from "#src/ui/shell/pages.ts";
  import type { Arrival } from "#src/ui/shell/pages.ts";
  import { createStagedCount } from "#src/ui/shared/staged-count.svelte.ts";
  import AppSearchBox from "#src/ui/shared/search/AppSearchBox.svelte";
  import { ROW_FADE, ROW_GLIDE } from "#src/ui/shared/motion.ts";
  import { flip } from "svelte/animate";
  import { fade } from "svelte/transition";
  import { ActionKind } from "#src/ui/view.ts";
  import type { Act, AppView, FocusView } from "#src/ui/view.ts";
  import { clockLabel } from "#src/ui/text/dates.ts";
  import { Button, Grid, ScrollViewer, StackPanel, TextBlock } from "winui-svelte/components";
  import { SettingsCard } from "winui-svelte/settings";

  interface Props {
    apps: readonly AppView[];
    focus: FocusView;
    act: Act;
    /** The app the page was opened on, which its row brings into view and highlights */
    arrival: Arrival | null;
  }

  const LISTED_APPS = 20;
  /** Rows built at a time: their pickers make them the slowest part of the page */
  const ROWS_PER_STAGE = 2;

  const props: Props = $props();
  let query = $state("");
  const shownApps = $derived.by(() => {
    const found = searchApps({
      apps: props.apps,
      query,
      limit: LISTED_APPS
    });
    const openedOnApp = props.apps.find(app => app.id === props.arrival?.itemId);
    const isOpenedOnMissing = query === "" && openedOnApp !== undefined && !found.includes(openedOnApp);
    if (isOpenedOnMissing) {
      return [...found, openedOnApp];
    }

    return found;
  });
  const builtRows = createStagedCount({
    total: () => shownApps.length,
    stage: ROWS_PER_STAGE
  });
  const canTakeBreak = $derived(props.focus.isOn && props.focus.breakEnd === null);
  const focusNote = $derived.by(() => {
    const { breakEnd } = props.focus;
    const isOnBreak = breakEnd !== null;
    if (isOnBreak) {
      return `On a break until ${clockLabel(breakEnd)}`;
    }

    return "While it is on, the apps you marked below are put away when you open them";
  });

  const TAKE_BREAK_LABEL = "Take 5 minutes";
</script>

<Grid class="groups">
  <TextBlock class="page-title" automationHeadingLevel={AutomationHeadingLevel.Level1}>{PAGE_DETAILS[Page.APPS].label}</TextBlock>
  <StackPanel class="focus-card">
    <SettingsCard description={focusNote} header="Focus mode" headerIcon={Glyph.FOCUS_MODE}>
      <StackPanel class="focus">
        {#if canTakeBreak}
          <Button automationId={AppsId.TAKE_BREAK} automationName={TAKE_BREAK_LABEL} onclick={() => props.act({ kind: ActionKind.TAKE_BREAK })}><IconText glyph={Glyph.TAKE_BREAK}>{TAKE_BREAK_LABEL}</IconText></Button>
        {/if}
        <Switch
          automationId={AppsId.FOCUS}
          automationName="Focus mode"
          isOn={props.focus.isOn}
          onchange={isOn => void props.act({
            kind: ActionKind.SET_FOCUS,
            isOn
          })}
        />
      </StackPanel>
    </SettingsCard>
  </StackPanel>

  <Grid class="apps">
    <Grid class="apps-header">
      <TextBlock class="card-title" automationHeadingLevel={AutomationHeadingLevel.Level2}>Your apps</TextBlock>
      <StackPanel class="search-cell">
        <AppSearchBox automationId={AppsId.APP_SEARCH} bind:query />
      </StackPanel>
    </Grid>
    <TextBlock class="quiet note">
      The ones you used most in the last four weeks. When a timer runs out, the app is put away until midnight.
    </TextBlock>
    <ScrollViewer class="app-list" horizontalScrollMode="Disabled">
      <StackPanel class="rows">
        {#each shownApps.slice(0, builtRows.current) as app (app.id)}
          <border transition:fade={ROW_FADE} animate:flip={ROW_GLIDE}>
            <AppRow act={props.act} {app} arrival={app.id === props.arrival?.itemId ? props.arrival : null} />
          </border>
        {:else}
          <TextBlock class="quiet empty" automationId={AppsId.NO_APPS}>{noMatchLabel(query)}</TextBlock>
        {/each}
      </StackPanel>
    </ScrollViewer>
  </Grid>
</Grid>

<style>
  /* The title and focus card stay put; only the app list scrolls */
  .groups {
    grid-template-rows: auto auto 1fr;
    row-gap: 20px;
  }

  .focus-card {
    grid-row: 2;
  }

  .focus {
    flex-direction: row;
    gap: 12px;
  }

  .apps {
    grid-template-rows: auto auto 1fr;
    grid-row: 3;
    row-gap: 4px;
  }

  .note {
    grid-row: 2;
  }

  .app-list {
    grid-row: 3;
    overflow-x: hidden;
  }

  .rows {
    gap: 4px;
  }

  .apps-header {
    grid-template-columns: 1fr auto;
  }

  .search-cell {
    grid-column: 2;
    align-self: center;
  }

  .empty {
    margin-top: 12px;
  }
</style>
