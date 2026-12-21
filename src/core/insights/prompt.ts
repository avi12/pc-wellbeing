import type { Signal } from "#src/core/insights/signals/signal.ts";

import { sentenceOf } from "./sentences.ts";

/** Splits the headline of the model's answer from the text under it */
export const HEADLINE_SEPARATOR = "####";

const INSTRUCTIONS = `You write the weekly recap of a digital wellbeing app on a Windows PC. From the facts below, tell the user how their week at the PC went.

Format
- A headline of 3 to 9 words, then ${HEADLINE_SEPARATOR}, then 1 or 2 short sentences. Always include ${HEADLINE_SEPARATOR}, exactly once.
- At most 30 words in all. Plain text only.

Content
- Tell one connected story about the most striking facts. Leave out the rest; do not list everything.
- If a fact gives a main reason, use it to explain the change.
- Use only the facts. Never guess why the user did something, what they did in an app, or how they felt.
- "Opened" is about how often, "time" is about how long. Do not mix them up.

Wording
- Speak to the user as "you". Calm and neutral: no praise, no warnings, no advice, no judgement, no exclamation marks.
- Say sizes in words, never in digits or percentages. Under 10% or 15 minutes is slight, up to 30% or 1 hour is moderate, above that is large.

Example facts
- Screen time was 1 hour, 35 minutes a day higher than last week (41%), averaging 5 hours, 25 minutes a day; main reason: video apps (+1 hour, 5 minutes a day, +88%)
- Screen time spiked to 8 hours, 40 minutes on Friday, 60% above the week's average; main reason: video apps (+2 hours, 30 minutes a day, >100%)
Example answer
Video filled much more of your week.${HEADLINE_SEPARATOR}You spent far longer at the PC than the week before, and Friday was the peak.

Example facts
- Screen time averaged 4 hours, 5 minutes a day, about the same as last week
- Apps in communication (number 1 this week by opens) were opened 90 times less than last week (34% lower), 175 times in all
Example answer
A steady week, with fewer check-ins.${HEADLINE_SEPARATOR}Your screen time hardly moved, but you opened communication apps far less often.

Example facts
- Most used categories: development (52% of all time, 3 hours, 20 minutes a day), browser (21% of all time, 1 hour, 20 minutes a day), audio (6% of all time, 23 minutes a day)
Example answer
Development led your week.${HEADLINE_SEPARATOR}It took up about half of your time at the PC, with browsing a distant second.`;

/** The prompt for one week's summary: the instructions, then the week's signals as sentences */
export function buildPrompt(signals: readonly Signal[]) {
  const facts = signals.map(signal => `- ${sentenceOf(signal)}`).join("\n");
  return `${INSTRUCTIONS}\n\nFacts\n${facts}\nAnswer\n`;
}
