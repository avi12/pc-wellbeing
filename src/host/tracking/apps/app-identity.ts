import path from "node:path";

import { appIdSchema } from "#src/core/usage/app-id.ts";

import type { FrontWindow } from "#src/host/tracking/front-window.ts";

const EXPLORER = "explorer.exe";
const EXPLORER_WINDOW_CLASS = "CabinetWClass";

// Parts of Windows that come to the front without being an app someone uses
const SYSTEM_SURFACES: ReadonlySet<string> = new Set([
  "applicationframehost.exe",
  "dwm.exe",
  "lockapp.exe",
  "logonui.exe",
  "searchapp.exe",
  "searchhost.exe",
  "shellexperiencehost.exe",
  "shellhost.exe",
  "startmenuexperiencehost.exe",
  "textinputhost.exe"
]);

/** The id an app is stored under: its executable's name, which stays the same when an update moves the app to a new folder */
export function appIdOf({ executablePath, className }: Pick<FrontWindow, "executablePath" | "className">) {
  const name = path.win32.basename(executablePath).toLowerCase();
  // The desktop and the taskbar are Explorer too
  const isDesktop = name === EXPLORER && className !== EXPLORER_WINDOW_CLASS;
  const isNoApp = name === "" || isDesktop || SYSTEM_SURFACES.has(name);
  if (isNoApp) {
    return null;
  }

  const parsed = appIdSchema.safeParse(name);
  return parsed.success ? parsed.data : null;
}
