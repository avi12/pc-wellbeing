import { z } from "#src/core/zod.ts";

import { HEADLINE_SEPARATOR } from "./prompt.ts";
import { summarySourceSchema } from "./summary-source.ts";

const MAX_WORDS = 50;
/** Bold and italic marks a writer may add, though the prompt asks for plain text */
const EMPHASIS = /\*{1,2}|_{2}/gu;

/** Words shown to someone: never empty */
export const wordsSchema = z.string().trim().min(1);

const SUMMARY_SHAPE = {
  headline: wordsSchema,
  text: wordsSchema
};

/** What the model wrote about a period */
export const summarySchema = z.object(SUMMARY_SHAPE).readonly();

export type Summary = z.infer<typeof summarySchema>;

/** A summary with the writer that wrote it; null for one kept from before writers were recorded */
export const writtenSummarySchema = z
  .object({
    ...SUMMARY_SHAPE,
    source: summarySourceSchema.nullable()
  })
  .readonly();

export type WrittenSummary = z.infer<typeof writtenSummarySchema>;

/** Splits a writer's answer into headline and text, without emphasis marks; null when it broke the format, which asks for another try */
export function parseSummary(answer: string) {
  const parts = answer
    .replaceAll(EMPHASIS, "")
    .split(HEADLINE_SEPARATOR)
    .map(part => part.replaceAll(/\s+/gu, " ").trim());
  const [headline, text, ...rest] = parts;
  const isWellFormed = Boolean(headline) && Boolean(text) && rest.length === 0;
  const isShort = answer.split(/\s+/u).length <= MAX_WORDS;
  if (!isWellFormed || !isShort) {
    return null;
  }

  return (
    summarySchema.safeParse({
      headline,
      text
    }).data ?? null
  );
}
