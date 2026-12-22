import type { Signal } from "#src/core/insights/signals/signal.ts";
import type { Span } from "#src/core/usage/span/spans.ts";
import { z } from "#src/core/zod.ts";

import { spanTerms } from "./period-words.ts";
import type { SpanTerms } from "./period-words.ts";
import { sentenceOf } from "./sentences.ts";

/** Splits the headline of the model's answer from the text under it */
export const HEADLINE_SEPARATOR = "####";

/** The text every writer is asked to write from: never empty */
export const promptSchema = z.string().min(1).brand<"Prompt">();

export type Prompt = z.infer<typeof promptSchema>;

/** What a summary is written from: the span of its period, whether that period is over, and its signals */
export interface Brief {
  readonly span: Span;
  readonly isOver: boolean;
  readonly signals: readonly Signal[];
}

/** The model's instructions, in the words of the span it writes about */
function instructionsOf({ noun, perDay, averaged, isOver }: SpanTerms & Pick<Brief, "isOver">) {
  const soFarRule = isOver
    ? ""
    : `\n- The ${noun} is still going on: say "so far", and never write as if it were over.`;
  return `You write the recap of one ${noun} for a digital wellbeing app on a Windows PC. From the facts below, tell the user how their ${noun} at the PC went.

Format
- A headline of 3 to 9 words, then ${HEADLINE_SEPARATOR}, then 1 or 2 short sentences. Always include ${HEADLINE_SEPARATOR}, exactly once.
- At most 30 words in all. Plain text only.

Content
- Tell one connected story about the most striking facts. Leave out the rest; do not list everything.
- If a fact gives a main reason, use it to explain the change.
- Use only the facts. Never guess why the user did something, what they did in an app, or how they felt.${soFarRule}
- "Opened" is about how often, "time" is about how long. Do not mix them up.

Wording
- Speak to the user as "you". Calm and neutral: no praise, no warnings, no advice, no judgement, no exclamation marks.
- Say sizes in words, never in digits or percentages. Under 10% or 15 minutes is slight, up to 30% or 1 hour is moderate, above that is large.

Example facts
- Screen time was 1 hour, 35 minutes${perDay} higher than the ${noun} before (41%), averaging 5 hours, 25 minutes${perDay}; main reason: video apps (+1 hour, 5 minutes${perDay}, +88%)
Example answer
Video filled much more of your ${noun}.${HEADLINE_SEPARATOR}You spent far longer at the PC than the ${noun} before.

Example facts
- Screen time ${averaged} 4 hours, 5 minutes${perDay}, about the same as the ${noun} before
- Apps in communication (number 1 this ${noun} by opens) were opened 90 times less than the ${noun} before (34% lower), 175 times in all
Example answer
A steady ${noun}, with fewer check-ins.${HEADLINE_SEPARATOR}Your screen time hardly moved, but you opened communication apps far less often.

Example facts
- Most used categories: development (52% of all time, 3 hours, 20 minutes${perDay}), browser (21% of all time, 1 hour, 20 minutes${perDay}), audio (6% of all time, 23 minutes${perDay})
Example answer
Development led your ${noun}.${HEADLINE_SEPARATOR}It took up about half of your time at the PC, with browsing a distant second.`;
}

/** The prompt for one period's summary: the instructions, then the period's signals as sentences */
export function buildPrompt({ span, isOver, signals }: Brief) {
  const instructions = instructionsOf({
    ...spanTerms(span),
    isOver
  });
  const facts = signals
    .map(
      signal =>
        `- ${sentenceOf({
          signal,
          span
        })}`
    )
    .join("\n");
  return promptSchema.parse(`${instructions}\n\nFacts\n${facts}\nAnswer\n`);
}
