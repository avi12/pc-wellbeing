import type { FluentGlyphName } from "winui-svelte/components";

/** The window's pages */
export const Page = {
  SCREEN_TIME: "screenTime",
  APPS: "apps",
  SETTINGS: "settings"
} as const;

export type Page = (typeof Page)[keyof typeof Page];

/** What each page's navigation item's automation id starts with, before the page */
export const PAGE_ID_PREFIX = "page";

/** Each page's name, in the navigation and as its title, its icon, and whether the whole page scrolls or it fills the window and scrolls only its own part */
export const PAGE_DETAILS = {
  [Page.SCREEN_TIME]: {
    label: "Screen time",
    glyph: "AreaChart",
    isScrolling: false
  },
  [Page.APPS]: {
    label: "Apps and limits",
    glyph: "AllApps",
    isScrolling: false
  },
  [Page.SETTINGS]: {
    label: "Settings",
    glyph: "Settings",
    isScrolling: true
  }
} as const satisfies Record<
  Page,
  {
    label: string;
    glyph: FluentGlyphName;
    isScrolling: boolean;
  }
>;

/** Where the window goes: a page, and optionally the item on it to bring into view and highlight, such as an app's id */
export interface PageTarget {
  page: Page;
  itemId?: string;
}

/** One time a page was opened on an item; opening it on the same item again makes a new one */
export interface Arrival {
  readonly itemId: string;
}
