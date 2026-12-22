import type { DatabaseSync } from "node:sqlite";

import { timestampSchema } from "#src/core/duration.ts";
import { storedSummarySourceSchema, SummarySource } from "#src/core/insights/summary-source.ts";
import { z } from "#src/core/zod.ts";

import { Table } from "./database.ts";

const SettingName = {
  INSIGHTS: "isInsightsEnabled",
  FOCUS: "isFocusOn",
  AI_SUMMARIES: "isAiSummaryOn",
  SUMMARY_SOURCE: "summarySource",
  COPILOT_PAUSE: "copilotPausedUntil",
  AUTO_UPDATE: "isAutoUpdateOn"
} as const;

type SettingName = (typeof SettingName)[keyof typeof SettingName];

const rowSchema = z.object({ value: z.string() }).optional();
const switchSchema = z.stringbool();
/** A moment kept as its text, such as when Copilot may be asked again */
const storedTimestampSchema = z.coerce.number().pipe(timestampSchema);

/** The settings that outlive a restart */
export function createSettingsStore(database: DatabaseSync) {
  const select = database.prepare(`SELECT value FROM ${Table.SETTINGS} WHERE name = :name`);
  const upsert = database.prepare(
    `
    INSERT INTO ${Table.SETTINGS} (name, value) VALUES (:name, :value)
    ON CONFLICT (name) DO UPDATE SET value = excluded.value
  `
  );

  /** A setting kept as text: what is stored, or `atFirst` when nothing readable is */
  function createValue<T>({ name, schema, atFirst }: { name: SettingName; schema: z.ZodType<T>; atFirst: T }) {
    return {
      get() {
        const row = rowSchema.parse(select.get({ name }));
        return row === undefined ? atFirst : (schema.safeParse(row.value).data ?? atFirst);
      },
      set(value: T) {
        upsert.run({
          name,
          value: String(value)
        });
      }
    };
  }

  function createSwitch({ name, isOnAtFirst }: { name: SettingName; isOnAtFirst: boolean }) {
    const value = createValue({
      name,
      schema: switchSchema,
      atFirst: isOnAtFirst
    });
    return {
      isOn: value.get,
      set: value.set
    };
  }

  return {
    insights: createSwitch({
      name: SettingName.INSIGHTS,
      isOnAtFirst: true
    }),
    focus: createSwitch({
      name: SettingName.FOCUS,
      isOnAtFirst: false
    }),
    /** Whether an AI writes the weekly summary at all; off until the user turns it on */
    aiSummaries: createSwitch({
      name: SettingName.AI_SUMMARIES,
      isOnAtFirst: false
    }),
    /** Whether an installed copy downloads newer versions by itself; on until the user turns it off */
    autoUpdate: createSwitch({
      name: SettingName.AUTO_UPDATE,
      isOnAtFirst: true
    }),
    summarySource: createValue({
      name: SettingName.SUMMARY_SOURCE,
      schema: storedSummarySourceSchema,
      atFirst: SummarySource.LOCAL
    }),
    copilotPause: createValue({
      name: SettingName.COPILOT_PAUSE,
      schema: storedTimestampSchema.nullable(),
      atFirst: null
    })
  };
}

export type SettingsStore = ReturnType<typeof createSettingsStore>;
