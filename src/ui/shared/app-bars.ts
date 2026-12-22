import { Category } from "#src/core/categories/category.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import type { AppView } from "#src/ui/view.ts";

/** The smallest scale a bar chart gets, so an empty or idle one still divides by something */
const MIN_LONGEST = 1;

/** The apps the host knows, looked up by the id a usage record carries */
export type AppsById = ReadonlyMap<AppId, AppView>;

/** Builds the lookup that turns a report's app ids back into names and icons */
export function appsByIdOf(apps: readonly AppView[]) {
  return new Map<AppId, AppView>(apps.map(app => [app.id, app]));
}

/** The app's name, or its id when the app is not known */
export function appName({ appsById, appId }: { appsById: AppsById; appId: AppId }) {
  return appsById.get(appId)?.name ?? appId;
}

/** One app's bar: who it is, the amount it stands for and how that reads */
export function appBar({
  appsById,
  appId,
  amount,
  label
}: {
  appsById: AppsById;
  appId: AppId;
  amount: number;
  label: string;
}) {
  const app = appsById.get(appId);
  return {
    id: appId,
    name: appName({
      appsById,
      appId
    }),
    icon: app?.icon ?? null,
    category: app?.category ?? Category.UNKNOWN,
    amount,
    label
  };
}

/** The largest amount, the length of a full bar */
export function longestOf(amounts: readonly number[]) {
  return Math.max(...amounts, MIN_LONGEST);
}
