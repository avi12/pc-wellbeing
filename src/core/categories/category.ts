import { z } from "#src/core/zod.ts";

/** What an app is for; the ids are stored, so they stay as they are */
export const Category = {
  AUDIO: "audio",
  BOOKS: "books",
  BROWSER: "browser",
  BUSINESS: "business",
  COMMUNICATION: "communication",
  CREATIVITY: "creativity",
  DEVELOPMENT: "development",
  EDUCATION: "education",
  ENTERTAINMENT: "entertainment",
  FINANCE: "finance",
  GAMING: "gaming",
  NEWS: "news",
  PHOTOS: "photos",
  PRODUCTIVITY: "productivity",
  SHOPPING: "shopping",
  SOCIAL: "social",
  TOOLS: "tools",
  VIDEO: "video",
  UNKNOWN: "unknown"
} as const;

/** A category id as stored and sent */
export const categorySchema = z.enum(Category);
export type Category = z.infer<typeof categorySchema>;

/** Too vague to explain a change in a week, so no sentence is about them */
export const VAGUE_CATEGORIES: ReadonlySet<Category> = new Set([Category.TOOLS, Category.UNKNOWN]);

/** The categories people most often want less of, the most likely first; the cards on single apps look here */
export const FOCUS_CATEGORIES: readonly Category[] = [
  Category.SOCIAL,
  Category.ENTERTAINMENT,
  Category.VIDEO,
  Category.BROWSER,
  Category.GAMING,
  Category.SHOPPING,
  Category.NEWS
];

const UNKNOWN_LABEL = "Uncategorized";

/** The name of a category on screen, such as "Gaming" */
export function categoryLabel(category: Category) {
  return category === Category.UNKNOWN ? UNKNOWN_LABEL : `${category.charAt(0).toUpperCase()}${category.slice(1)}`;
}
