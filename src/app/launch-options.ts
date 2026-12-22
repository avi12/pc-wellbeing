import { createHash } from "node:crypto";
import path from "node:path";
import { parseArgs } from "node:util";

import { PRODUCT_ID } from "#src/core/release/product.ts";
import { z } from "#src/core/zod.ts";
import { dataFolderSchema, folderSchema } from "#src/host/storage/data-folder.ts";
import type { DataFolder } from "#src/host/storage/data-folder.ts";
import { BACKGROUND_FLAG } from "#src/host/system/autostart.ts";

const KEY_LENGTH = 16;

// A flag given the wrong way is as good as not given
const launchValuesSchema = z.object({
  data: folderSchema.optional().catch(undefined),
  background: z.boolean().optional().catch(undefined)
});

/** The command line: `--background` is a start with Windows, with no window; `--data <folder>` keeps another copy's usage, for a demo or a test */
export function parseLaunchOptions({ args, localAppData }: { args: readonly string[]; localAppData: string }) {
  const { values } = parseArgs({
    args: [...args],
    strict: false,
    options: {
      data: {
        type: "string"
      },
      [BACKGROUND_FLAG.slice(2)]: {
        type: "boolean"
      }
    }
  });
  const { data, background } = launchValuesSchema.parse(values);
  return {
    isBackground: background === true,
    dataFolder: dataFolderSchema.parse(data === undefined ? path.join(localAppData, PRODUCT_ID) : path.resolve(data))
  };
}

/** One copy of the app runs per data folder */
export function instanceKeyOf(dataFolder: DataFolder) {
  const folderHash = createHash("sha256").update(dataFolder.toLowerCase()).digest("hex").slice(0, KEY_LENGTH);
  return `${PRODUCT_ID}-${folderHash}`;
}
