import path from "node:path";

import { z } from "#src/core/zod.ts";

/** A folder named on the command line or found on disk: any path that is not empty */
export const folderSchema = z.string().min(1);

/** The folder that holds one copy's usage database, icons and model */
export const dataFolderSchema = folderSchema.brand("DataFolder");
export type DataFolder = z.infer<typeof dataFolderSchema>;

/** The folders a data folder holds beside its database */
const Subfolder = {
  ICONS: "icons",
  MODEL: "model"
} as const;

/** Where app and tray icons are saved, inside a data folder */
export function iconFolderOf(dataFolder: DataFolder) {
  return path.join(dataFolder, Subfolder.ICONS);
}

/** Where the model and its runner are downloaded, inside a data folder */
export function modelFolderOf(dataFolder: DataFolder) {
  return path.join(dataFolder, Subfolder.MODEL);
}
