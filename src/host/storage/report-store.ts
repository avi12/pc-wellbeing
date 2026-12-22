import type { DatabaseSync } from "node:sqlite";

import { summarySourceSchema } from "#src/core/insights/summary-source.ts";
import { writtenSummarySchema } from "#src/core/insights/summary.ts";
import type { WrittenSummary } from "#src/core/insights/summary.ts";
import type { Period } from "#src/core/usage/span/period.ts";
import { spanSchema } from "#src/core/usage/span/spans.ts";
import type { Span } from "#src/core/usage/span/spans.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";

import { Table } from "./database.ts";

const storedWordsSchema = z.object({
  headline: z.string().nullable(),
  text: z.string().nullable(),
  source: z.string().nullable()
});

/** A row's summary; null when the words never came or no longer read as a summary */
function summaryOfRow({ headline, text, source }: z.infer<typeof storedWordsSchema>) {
  const isUnwritten = headline === null || text === null;
  if (isUnwritten) {
    return null;
  }

  return writtenSummarySchema
    .nullable()
    .catch(null)
    .parse({
      headline,
      text,
      source: summarySourceSchema.nullable().catch(null).parse(source)
    });
}

const reportsSchema = z.array(
  storedWordsSchema
    .extend({
      span: spanSchema,
      first: dayKeySchema
    })
    .transform(({ span, first, ...words }) => ({
      span,
      first,
      summary: summaryOfRow(words)
    }))
);

/** Where a period's report is kept: its span and its first day */
type ReportKey = Pick<Period, "span" | "first">;

/**
 * The periods that got their report, made on schedule or asked for; their numbers come from the events, so only
 * the model's words are stored, one row per period
 */
export function createReportStore(database: DatabaseSync) {
  const selectOfSpan = database.prepare(
    `SELECT span, first, headline, summary AS text, source FROM ${Table.REPORTS} WHERE span = :span ORDER BY first DESC`
  );
  const selectOne = database.prepare(
    `SELECT span, first, headline, summary AS text, source FROM ${Table.REPORTS} WHERE span = :span AND first = :first`
  );
  const upsert = database.prepare(
    `
    INSERT INTO ${Table.REPORTS} (span, first, headline, summary, source) VALUES (:span, :first, :headline, :text, :source)
    ON CONFLICT (span, first) DO UPDATE SET headline = excluded.headline, summary = excluded.summary, source = excluded.source
  `
  );

  return {
    /** A span's reports, newest first */
    ofSpan(span: Span) {
      return reportsSchema.parse(selectOfSpan.all({ span }));
    },
    find({ span, first }: ReportKey) {
      return reportsSchema
        .parse(
          selectOne.all({
            span,
            first
          })
        )
        .at(0);
    },
    save({ period, summary }: { period: ReportKey; summary: WrittenSummary | null }) {
      upsert.run({
        span: period.span,
        first: period.first,
        headline: summary?.headline ?? null,
        text: summary?.text ?? null,
        source: summary?.source ?? null
      });
    }
  };
}

export type ReportStore = ReturnType<typeof createReportStore>;
