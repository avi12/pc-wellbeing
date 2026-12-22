import { z } from "#src/core/zod.ts";

const LOWER_CASE_FILE_NAME_WITHOUT_FOLDER = /^[^\\/:*?"<>|A-Z]+$/u;

/** The id an app is stored under: its executable's name, in lower case, which stays when an update moves it */
export const appIdSchema = z.string().regex(LOWER_CASE_FILE_NAME_WITHOUT_FOLDER).brand("AppId");
export type AppId = z.infer<typeof appIdSchema>;

/** The full path of an app's executable, as Windows reports the process behind a window */
export const executablePathSchema = z.string().min(1).brand("ExecutablePath");
export type ExecutablePath = z.infer<typeof executablePathSchema>;

/** Where an app's icon was saved as a PNG file */
export const iconPathSchema = z.string().min(1).brand("IconPath");
