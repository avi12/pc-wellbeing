<script lang="ts">
  import { automationIdOf } from "#src/ui/shared/automation-id.ts";
  import { NavigationViewBackButtonVisible } from "winui-svelte/enums";
  import "./theme.css";
  import AppsPage from "#src/ui/apps/AppsPage.svelte";
  import SettingsPage from "#src/ui/settings/SettingsPage.svelte";
  import { Page, PAGE_DETAILS, PAGE_ID_PREFIX } from "#src/ui/shell/pages.ts";
  import type { Arrival, PageTarget } from "#src/ui/shell/pages.ts";
  import PageFrame from "#src/ui/shell/PageFrame.svelte";
  import ScreenTimePage from "#src/ui/screen-time/ScreenTimePage.svelte";
  import { VIEW_NAME } from "#src/ui/view.ts";
  import type { Action, ViewState } from "#src/ui/view.ts";
  import { displayLocale } from "#src/ui/text/display-locale.svelte.ts";
  import { untrack } from "svelte";
  import type { Snippet } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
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
  /** The pages opened so far: each is built the first time it is opened, then stays built out of sight */
  const builtPages = new SvelteSet<Page>([Page.SCREEN_TIME]);
  /** The item the page was opened on, which it brings into view and highlights */
  let arrival = $state.raw<Arrival | null>(null);

  /** Goes to a page, focused on one of its items when the target names one */
  function open({ page: target, itemId }: PageTarget) {
    builtPages.add(target);
    page = target;
    arrival = itemId === undefined ? null : { itemId };
  }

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

  // The first count seen is where this window starts, not a request: a window rebuilt while the app runs (a span
  // switch, a live update) would otherwise answer an old request again and jump to the front or to a page
  let lastFocusRequest: number | undefined;
  let lastScreenTimeRequest: number | undefined;

  // A clicked weekly report notice asks for the screen time page, which shows its week
  $effect(() => {
    const request = view?.screenTimeRequest;
    const isNewRequest = lastScreenTimeRequest !== undefined && request !== lastScreenTimeRequest;
    lastScreenTimeRequest = request;

    if (isNewRequest) {
      open({ page: Page.SCREEN_TIME });
    }
  });

  $effect(() => {
    const request = view?.focusRequest;
    const isNewRequest = lastFocusRequest !== undefined && request !== lastFocusRequest;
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
    const selected = Object.values(Page).find(id => id === unboxed(args.selectedItemContainer?.tag));
    // Selecting the page the window already went to keeps the item it was opened on
    const isOtherPage = selected !== undefined && selected !== page;
    if (isOtherPage) {
      open({ page: selected });
    }
  }}
  openPaneLength={220}
>
  {#snippet menuItems()}
    {#each Object.values(Page) as id (id)}
      <NavigationViewItem
        automationId={automationIdOf({ prefix: PAGE_ID_PREFIX, key: id })}
        isSelected={page === id}
        tag={id}
      >
        {#snippet icon()}
          <FontIcon glyph={PAGE_DETAILS[id].glyph} />
        {/snippet}
        {PAGE_DETAILS[id].label}
      </NavigationViewItem>
    {/each}
  {/snippet}
  <Grid class="content">
    {#if view}
      {#each builtPages as built (built)}
        <PageFrame isScrolling={PAGE_DETAILS[built].isScrolling} isShown={built === page}>
          {@render PAGE_VIEWS[built](view)}
        </PageFrame>
      {/each}
    {/if}
  </Grid>
</NavigationView>

{#snippet screenTimePage(shown: ViewState)}
  <ScreenTimePage {act} {open} openSettings={() => open({ page: Page.SETTINGS })} view={shown} />
{/snippet}

{#snippet appsPage(shown: ViewState)}
  <AppsPage {act} apps={shown.apps} {arrival} focus={shown.focus} />
{/snippet}

{#snippet settingsPage(shown: ViewState)}
  <SettingsPage {act} view={shown} />
{/snippet}

<style>
  .content {
    grid-template-rows: 1fr;
  }
</style>
