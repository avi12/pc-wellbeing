import type { TrayNotice } from "#src/app/limits/notice-text.ts";
import { shortDuration } from "#src/core/duration.ts";
import { Span } from "#src/core/usage/span/spans.ts";

/** How a report's notice names each span; adding a span is an entry here */
const NOTICE_WORDS = {
  [Span.DAY]: {
    title: "Your daily insights",
    when: "yesterday"
  },
  [Span.WEEK]: {
    title: "Your weekly insights",
    when: "last week"
  },
  [Span.MONTH]: {
    title: "Your monthly insights",
    when: "last month"
  },
  [Span.YEAR]: {
    title: "Your yearly insights",
    when: "last year"
  },
  [Span.YEAR_BLOCK]: {
    title: "Your insights",
    when: "in those years"
  }
} as const satisfies Record<
  Span,
  {
    title: string;
    /** When the reported period was, seen from the day its report comes */
    when: string;
  }
>;

/** "Your weekly insights: You spent 21h on your PC last week" */
export function reportNotice({ span, milliseconds }: { span: Span; milliseconds: number }) {
  const { title, when } = NOTICE_WORDS[span];
  return {
    title,
    body: `You spent ${shortDuration(milliseconds)} on your PC ${when}`
  } satisfies TrayNotice;
}
