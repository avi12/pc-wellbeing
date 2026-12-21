import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { iconPathSchema } from "#src/core/usage/app-id.ts";
import type { AppId, ExecutablePath } from "#src/core/usage/app-id.ts";
import type { AppStore } from "#src/host/storage/app-store.ts";
import { appIdOf } from "#src/host/tracking/apps/app-identity.ts";
import type { FrontWindow, ProcessId, WindowHandle } from "#src/host/tracking/front-window.ts";

const ICON_NAME_LENGTH = 16;

/** The app in front, and the window it is in front with */
export interface FrontApp {
  readonly id: AppId;
  readonly handle: WindowHandle;
}

/** Names the app in front, and stores its name and icon the first time it is seen or after it moved */
export function createFrontAppReader({
  apps,
  iconFolder,
  readFrontWindow,
  detailsOf,
  isOwnProcess
}: {
  apps: AppStore;
  iconFolder: string;
  readFrontWindow(): FrontWindow | null;
  detailsOf(executablePath: ExecutablePath): {
    name: string;
    icon: Buffer | null;
  };
  isOwnProcess(processId: ProcessId): boolean;
}) {
  const knownPaths = new Map(apps.all().map(app => [app.id, app.path]));

  function saveIcon({ id, png }: { id: AppId; png: Buffer | null }) {
    if (png === null) {
      return null;
    }

    mkdirSync(iconFolder, { recursive: true });
    const name = createHash("sha256").update(id).digest("hex").slice(0, ICON_NAME_LENGTH);
    const iconPath = path.join(iconFolder, `${name}.png`);
    writeFileSync(iconPath, png);
    return iconPathSchema.parse(iconPath);
  }

  function remember({ id, executablePath }: { id: AppId; executablePath: ExecutablePath }) {
    if (knownPaths.get(id) === executablePath) {
      return;
    }

    const { name, icon } = detailsOf(executablePath);
    apps.save({
      id,
      name,
      path: executablePath,
      icon: saveIcon({
        id,
        png: icon
      })
    });
    knownPaths.set(id, executablePath);
  }

  return function readFrontApp() {
    const front = readFrontWindow();
    const isNotUse = front === null || isOwnProcess(front.processId);
    if (isNotUse) {
      return null;
    }

    const id = appIdOf(front);
    if (id === null) {
      return null;
    }

    const { handle, executablePath } = front;
    remember({
      id,
      executablePath
    });
    return {
      id,
      handle
    } satisfies FrontApp;
  };
}
