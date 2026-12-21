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

/** Open (the double click's row, so bold), the switches, Quit */
export function createTrayMenu({
  open,
  switches,
  quit
}: {
  open(): void;
  switches: readonly TraySwitch[];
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
      id: "quit",
      label: "Quit",
      onselect: quit
    }
  ]);
}
