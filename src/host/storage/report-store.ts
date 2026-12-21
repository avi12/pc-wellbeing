import type { DatabaseSync } from "node:sqlite";

import { summarySchema } from "#src/core/insights/summary.ts";
import type { Summary } from "#src/core/insights/summary.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";

import { Table } from "./database.ts";

const reportsSchema = z.array(
  z
    .object({
      weekStart: dayKeySchema,
      headline: z.string().nullable(),
      text: z.string().nullable()
    })
    // A week whose words never came, or no longer read as a summary, has none
    .transform(({ weekStart, headline, text }) => ({
      weekStart,
      summary: summarySchema
        .nullable()
        .catch(null)
        .parse(
          headline === null || text === null
            ? null
            : {
                headline,
                text
              }
        )
    }))
);

/** The weeks that got their report; their numbers come from the events, so only the model's words are stored */
export function createReportStore(database: DatabaseSync) {
  const select = database.prepare(
    `SELECT week_start AS weekStart, headline, summary AS text FROM ${Table.REPORTS} ORDER BY week_start DESC`
  );
  const upsert = database.prepare(
    `
    INSERT INTO ${Table.REPORTS} (week_start, headline, summary) VALUES (:weekStart, :headline, :text)
    ON CONFLICT (week_start) DO UPDATE SET headline = excluded.headline, summary = excluded.summary
  `
  );

  function all() {
    return reportsSchema.parse(select.all());
  }

  return {
    /** Newest first */
    all,
    find(weekStart: DayKey) {
      return all().find(report => report.weekStart === weekStart);
    },
    save({ weekStart, summary }: { weekStart: DayKey; summary: Summary | null }) {
      upsert.run({
        weekStart,
        headline: summary?.headline ?? null,
        text: summary?.text ?? null
      });
    }
  };
}

export type ReportStore = ReturnType<typeof createReportStore>;
