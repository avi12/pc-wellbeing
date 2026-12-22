import { z } from "#src/core/zod.ts";

const ENGLISH = "en";

function isKnownLocale(name: string) {
  return Intl.DateTimeFormat.supportedLocalesOf(name).length > 0;
}

/** A locale Intl formats in, such as "en-IL" */
const localeNameSchema = z.string().refine(isKnownLocale).brand("LocaleName");
export type LocaleName = z.infer<typeof localeNameSchema>;

/** The locale dates and times are shown in: the words stay English, the order, clock and week follow the region ("he-IL" gives "en-IL") */
export function displayLocaleOf(regionLocale: string) {
  const { region } = new Intl.Locale(regionLocale).maximize();
  const regional = `${ENGLISH}-${region ?? ""}`;
  const hasRegionalEnglish = region !== undefined && isKnownLocale(regional);
  return localeNameSchema.parse(hasRegionalEnglish ? regional : ENGLISH);
}
