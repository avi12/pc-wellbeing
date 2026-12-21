import { defineMenu, MenuItemKind } from "winui-svelte/tray/menu";

import { PRODUCT_NAME } from "#src/core/product.ts";

const SEPARATOR = MenuItemKind.SEPARATOR;

/** A tray line with a check mark */
export interface TraySwitch {
  readonly id: string;
  readonly label: string;
  isOn(): boolean;
  toggle(): void;
}

/** A newer version waiting for a restart */
export interface TrayUpdate {
  isReady(): boolean;
  restart(): void;
}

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
      id: "open",
      label: `Open ${PRODUCT_NAME}`,
      isBold: true,
      onselect: open
    },
    {
      kind: SEPARATOR,
      id: "switches"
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
      id: "end"
    },
    {
      kind: MenuItemKind.COMMAND,
      id: "update",
      label: "Restart to update",
      isVisible: () => update.isReady(),
      onselect: update.restart
    },
    {
      kind: MenuItemKind.COMMAND,
      id: "quit",
      label: "Quit",
      onselect: quit
    }
  ]);
}
