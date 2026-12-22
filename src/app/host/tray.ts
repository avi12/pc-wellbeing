import { balloons, createStandaloneTray, themedIcon } from "winui-svelte/tray/standalone";

import type { AutoUpdate } from "#src/app/update/auto-update.ts";
import type { WellbeingParts } from "#src/app/wellbeing/parts.ts";
import type { Wellbeing } from "#src/app/wellbeing/wellbeing.ts";
import { createTrayMenu, TrayItemId } from "#src/app/window/tray-menu.ts";
import type { WindowSession } from "#src/app/window/window-session.ts";
import { PRODUCT_NAME } from "#src/core/release/product.ts";
import { ActionKind } from "#src/ui/view.ts";

/** The tray icon and its menu; each switch goes through `wellbeing` like the window's own */
export function createHostTray({
  icon,
  session,
  wellbeing,
  parts,
  updates,
  openNotice,
  quit
}: {
  icon: Parameters<typeof createStandaloneTray>[0]["icon"];
  session: WindowSession;
  wellbeing: Wellbeing;
  parts: WellbeingParts;
  updates: AutoUpdate;
  /** Opens what a clicked notice told of */
  openNotice(): void;
  quit(): void;
}) {
  return createStandaloneTray({
    icon,
    tooltip: PRODUCT_NAME,
    onclick: session.show,
    onballoonclick: openNotice,
    menu: createTrayMenu({
      open: session.show,
      switches: [
        {
          id: TrayItemId.FOCUS,
          label: "Focus mode",
          isOn: parts.focus.isOn,
          toggle: () =>
            wellbeing.handle({
              kind: ActionKind.SET_FOCUS,
              isOn: !parts.focus.isOn()
            })
        },
        {
          id: TrayItemId.INSIGHTS,
          label: "Make a report every week",
          isOn: parts.insightsSetting.isOn,
          toggle: () =>
            wellbeing.handle({
              kind: ActionKind.SET_INSIGHTS,
              isEnabled: !parts.insightsSetting.isOn()
            })
        },
        {
          id: TrayItemId.STARTUP,
          label: "Start with Windows",
          isOn: parts.autostart.isEnabled,
          toggle: () =>
            wellbeing.handle({
              kind: ActionKind.SET_AUTOSTART,
              isEnabled: !parts.autostart.isEnabled()
            })
        }
      ],
      update: {
        isReady: updates.isReady,
        restart() {
          updates.requestRestart();
          quit();
        }
      },
      quit
    }),
    extras: [balloons, themedIcon]
  });
}
