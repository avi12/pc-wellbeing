import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { TestContext } from "node:test";

import { appIdSchema, executablePathSchema } from "#src/core/usage/app-id.ts";
import { createAppStore } from "#src/host/storage/app-store.ts";
import { dataFolderSchema } from "#src/host/storage/data-folder.ts";
import { openDatabase } from "#src/host/storage/database.ts";

/** The one app the test database knows */
export const APP_A = appIdSchema.parse("a");

/** A database in a folder of its own that knows the app "a", gone after the test */
export function openTestDatabase(context: TestContext) {
  const folder = dataFolderSchema.parse(mkdtempSync(path.join(tmpdir(), "pc-wellbeing-")));
  const database = openDatabase(folder);
  context.after(() => {
    database.close();
    rmSync(folder, { recursive: true });
  });
  createAppStore(database).save({
    id: APP_A,
    name: "A",
    path: executablePathSchema.parse("a.exe"),
    icon: null
  });
  return database;
}
