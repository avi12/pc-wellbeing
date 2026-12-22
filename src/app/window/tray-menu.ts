import { defineMenu, MenuItemKind } from "winui-svelte/tray/menu";

import { PRODUCT_NAME } from "#src/core/release/product.ts";

const SEPARATOR = MenuItemKind.SEPARATOR;

/** A tray line with a check mark */
export interface TraySwitch {
  readonly id: TrayItemId;
  readonly label: string;
  isOn(): boolean;
  toggle(): void;
}

/** A newer version waiting for a restart */
export interface TrayUpdate {
  isReady(): boolean;
  restart(): void;
}

/** The tray menu's items, by the id the menu keeps them under */
export const TrayItemId = {
  OPEN: "open",
  SWITCHES: "switches",
  FOCUS: "focus",
  INSIGHTS: "insights",
  STARTUP: "startup",
  END: "end",
  UPDATE: "update",
  QUIT: "quit"
} as const;

export type TrayItemId = (typeof TrayItemId)[keyof typeof TrayItemId];

/** Open (the double click's row, so bold), the switches, Restart to update while one waits, Quit */
export function createTrayMenu({
  open,
  switches,
  update,
  quit
}: {
  open(): void;
  switches: readonly TraySwitch[];
  update: TrayUpdate;
  quit(): void;
}) {
  return defineMenu([
    {
      kind: MenuItemKind.COMMAND,
      id: TrayItemId.OPEN,
      label: `Open ${PRODUCT_NAME}`,
      isBold: true,
      onselect: open
    },
    {
      kind: SEPARATOR,
      id: TrayItemId.SWITCHES
    },
    ...switches.map(({ id, label, isOn, toggle }) => ({
      kind: MenuItemKind.CHECK,
      id,
      label,
      isChecked: () => isOn(),
      onselect: toggle
    })),
    {
      kind: SEPARATOR,
      id: TrayItemId.END
    },
    {
      kind: MenuItemKind.COMMAND,
      id: TrayItemId.UPDATE,
      label: "Restart to update",
      isVisible: () => update.isReady(),
      onselect: update.restart
    },
    {
      kind: MenuItemKind.COMMAND,
      id: TrayItemId.QUIT,
      label: "Quit",
      onselect: quit
    }
  ]);
}
