import { Category } from "#src/core/categories/category.ts";

/** Each category's name on screen */
const CATEGORY_LABELS = {
  [Category.AUDIO]: "Audio",
  [Category.BOOKS]: "Books",
  [Category.BROWSER]: "Browser",
  [Category.BUSINESS]: "Business",
  [Category.COMMUNICATION]: "Communication",
  [Category.CREATIVITY]: "Creativity",
  [Category.DEVELOPMENT]: "Development",
  [Category.EDUCATION]: "Education",
  [Category.ENTERTAINMENT]: "Entertainment",
  [Category.FINANCE]: "Finance",
  [Category.GAMING]: "Gaming",
  [Category.NEWS]: "News",
  [Category.PHOTOS]: "Photos",
  [Category.PRODUCTIVITY]: "Productivity",
  [Category.SHOPPING]: "Shopping",
  [Category.SOCIAL]: "Social",
  [Category.TOOLS]: "Tools",
  [Category.VIDEO]: "Video",
  [Category.UNKNOWN]: "Uncategorized"
} as const satisfies Record<Category, string>;

/** The name of a category on screen, such as "Gaming" */
export function categoryLabel(category: Category) {
  return CATEGORY_LABELS[category];
}
