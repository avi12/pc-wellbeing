import { z } from "#src/core/zod.ts";

import { HEADLINE_SEPARATOR } from "./prompt.ts";

const MAX_WORDS = 50;

/** Words shown to someone: never empty */
export const wordsSchema = z.string().trim().min(1);

/** What the model wrote about a period */
export const summarySchema = z
  .object({
    headline: wordsSchema,
    text: wordsSchema
  })
  .readonly();

export type Summary = z.infer<typeof summarySchema>;

/** Splits the model's answer into headline and text; null when it broke the format, which asks for another try */
export function parseSummary(answer: string) {
  const parts = answer.split(HEADLINE_SEPARATOR).map(part => part.replaceAll(/\s+/gu, " ").trim());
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
