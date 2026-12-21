import type { ExecutablePath } from "#src/core/usage/app-id.ts";

import { Category, CATEGORY_DETAILS } from "./category.ts";

const NAME_SEPARATOR = ",";
const FOLDER_SEPARATOR = "\\";

const ALL_CATEGORIES = Object.values(Category);

const categoryByExecutable = new Map(
  ALL_CATEGORIES.flatMap(category =>
    CATEGORY_DETAILS[category].executables
      .split(NAME_SEPARATOR)
      .filter(executable => executable !== "")
      .map(executable => [executable, category] as const)
  )
);

/** The category of an app from the full path of its executable; unknown when no list has it, and then the user can pick one */
export function guessCategory(executablePath: ExecutablePath) {
  const path = executablePath.toLowerCase();
  const executable = path.slice(path.lastIndexOf(FOLDER_SEPARATOR) + 1).replace(/\.exe$/u, "");
  const listed = categoryByExecutable.get(executable);
  if (listed !== undefined) {
    return listed;
  }

  const byFolder = ALL_CATEGORIES.find(category =>
    CATEGORY_DETAILS[category].folders.some(folder => path.includes(`${folder}${FOLDER_SEPARATOR}`))
  );
  return byFolder ?? Category.UNKNOWN;
}
