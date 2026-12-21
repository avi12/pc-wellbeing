/** The locale the window shows dates and times in; the host sends it, and every label made from it follows a change */
export const displayLocale = $state({ name: new Intl.DateTimeFormat().resolvedOptions().locale });
