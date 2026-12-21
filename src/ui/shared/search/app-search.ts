import { categoryLabel } from "#src/ui/text/kinds/category-words.ts";
import type { AppView } from "#src/ui/view.ts";

/** The apps whose name or category holds every word of `query`, in their order; the first `limit` of them when it is empty */
export function searchApps<Listed extends Pick<AppView, "category" | "name">>({
  apps,
  query,
  limit
}: {
  apps: readonly Listed[];
  query: string;
  limit: number;
}) {
  const words = query.toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  if (words.length === 0) {
    return apps.slice(0, limit);
  }

  return apps.filter(app => {
    const haystack = `${app.name} ${categoryLabel(app.category)}`.toLocaleLowerCase();
    return words.every(word => haystack.includes(word));
  });
}

/** What an app list says when the search matches nothing */
export function noMatchLabel(query: string) {
  return `No app matches “${query}”`;
}
