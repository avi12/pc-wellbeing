<script lang="ts">
  import { automationIdOf } from "#src/ui/shared/automation-id.ts";
  import { NavigationViewBackButtonVisible } from "winui-svelte/enums";
  import "./theme.css";
  import AppsPage from "#src/ui/apps/AppsPage.svelte";
  import SettingsPage from "#src/ui/settings/SettingsPage.svelte";
  import { Page, PAGE_DETAILS, PAGE_ID_PREFIX } from "#src/ui/shell/pages.ts";
  import PageFrame from "#src/ui/shell/PageFrame.svelte";
  import ScreenTimePage from "#src/ui/screen-time/ScreenTimePage.svelte";
  import { VIEW_NAME } from "#src/ui/view.ts";
  import type { Action, ViewState } from "#src/ui/view.ts";
  import { displayLocale } from "#src/ui/text/display-locale.svelte.ts";
  import { untrack } from "svelte";
  import type { Snippet } from "svelte";
  import { unboxed } from "winui-svelte";
  import { FontIcon, Grid, NavigationView, NavigationViewItem } from "winui-svelte/components";
  import { hostState } from "winui-svelte/state";
  import type { HostChannel } from "winui-svelte/state";


  interface Props {
    channel: HostChannel;
    /** Brings the window to the front when the host asks; the dev window has no way to */
    bringToFront?: () => void;
  }

  const props: Props = $props();
  const channel = untrack(() => props.channel);
  const host = hostState<ViewState>({
    channel,
    name: VIEW_NAME
  });
  let page = $state<Page>(Page.SCREEN_TIME);

  const view = $derived(host.current);

  /** What each page draws */
  const PAGE_VIEWS = {
    [Page.SCREEN_TIME]: screenTimePage,
    [Page.APPS]: appsPage,
    [Page.SETTINGS]: settingsPage
  } satisfies Record<Page, Snippet<[ViewState]>>;

  // The labels made from the locale follow it the moment the host sends a new one
  $effect.pre(() => {
    const hasView = view !== undefined;
    if (hasView) {
      displayLocale.name = view.locale;
    }
  });

  async function act(action: Action) {
    await channel.send(action);
  }

  let lastFocusRequest = 0;
  let lastScreenTimeRequest = 0;

  // A clicked weekly report notice asks for the screen time page, which shows its week
  $effect(() => {
    const request = view?.screenTimeRequest ?? 0;
    const isNewRequest = request !== lastScreenTimeRequest;
    lastScreenTimeRequest = request;

    if (isNewRequest) {
      page = Page.SCREEN_TIME;
    }
  });

  $effect(() => {
    const request = view?.focusRequest ?? 0;
    const isNewRequest = request !== lastFocusRequest;
    lastFocusRequest = request;

    if (isNewRequest) {
      props.bringToFront?.();
    }
  });
</script>

<NavigationView
  class="shell"
  isBackButtonVisible={NavigationViewBackButtonVisible.Collapsed}
  isSettingsVisible={false}
  onselectionchanged={(_sender, args) => {
    page = Object.values(Page).find(id => id === unboxed(args.selectedItemContainer?.tag)) ?? page;
  }}
  openPaneLength={220}
>
  {#snippet menuItems()}
    {#each Object.values(Page) as id (id)}
      <NavigationViewItem
        automationId={automationIdOf({ prefix: PAGE_ID_PREFIX, key: id })}
        content={PAGE_DETAILS[id].label}
        isSelected={page === id}
        tag={id}
      >
        {#snippet icon()}
          <FontIcon glyph={PAGE_DETAILS[id].glyph} />
        {/snippet}
      </NavigationViewItem>
    {/each}
  {/snippet}
  <Grid class="content">
    {#if view}
      {#key page}
        <PageFrame isScrolling={PAGE_DETAILS[page].isScrolling}>
          {@render PAGE_VIEWS[page](view)}
        </PageFrame>
      {/key}
    {/if}
  </Grid>
</NavigationView>

{#snippet screenTimePage(shown: ViewState)}
  <ScreenTimePage {act} openSettings={() => (page = Page.SETTINGS)} view={shown} />
{/snippet}

{#snippet appsPage(shown: ViewState)}
  <AppsPage {act} apps={shown.apps} focus={shown.focus} />
{/snippet}

{#snippet settingsPage(shown: ViewState)}
  <SettingsPage {act} view={shown} />
{/snippet}

<style>
  .content {
    grid-template-rows: 1fr;
  }
</style>
