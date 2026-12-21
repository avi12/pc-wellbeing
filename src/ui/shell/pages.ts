import type { FluentGlyphName } from "winui-svelte/components";

/** The window's pages */
export const Page = {
  TODAY: "today",
  WEEK: "week",
  APPS: "apps",
  SETTINGS: "settings"
} as const;

export type Page = (typeof Page)[keyof typeof Page];

/** Each page's name, in the navigation and as its title, and its icon */
export const PAGE_DETAILS = {
  [Page.TODAY]: {
    label: "Today",
    glyph: "CalendarDay"
  },
  [Page.WEEK]: {
    label: "Weekly insights",
    glyph: "AreaChart"
  },
  [Page.APPS]: {
    label: "Apps and limits",
    glyph: "AllApps"
  },
  [Page.SETTINGS]: {
    label: "Settings",
    glyph: "Settings"
  }
} as const satisfies Record<
  Page,
  {
    label: string;
    glyph: FluentGlyphName;
  }
>;
