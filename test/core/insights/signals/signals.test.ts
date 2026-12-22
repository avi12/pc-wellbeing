import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { buildPrompt } from "#src/core/insights/prompt.ts";
import { sentenceOf } from "#src/core/insights/sentences.ts";
import { SignalKind } from "#src/core/insights/signals/signal.ts";
import { findSignals } from "#src/core/insights/signals/signals.ts";
import type { PeriodUsage } from "#src/core/usage/span/period-usage.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { LAST_WEEK_START, MONDAY_WEEK, usageOf, WEEK_START, weekOf } from "#test/support/weeks.ts";

const FLAT = [4, 4, 4, 4, 4, 4, 4];
const DAY = dayKeySchema.parse("2026-12-21");
const DAY_BEFORE = dayKeySchema.parse("2026-12-20");

function kindsOf({ week, before = null }: { week: PeriodUsage; before?: PeriodUsage | null }) {
  return findSignals({
    usage: week,
    before,
    rules: MONDAY_WEEK
  }).map(signal => signal.kind);
}

describe("findSignals", () => {
  it("calls an unchanged week steady and lists its top categories", () => {
    const week = weekOf({
      hours: {
        development: FLAT
      }
    });
    assert.deepEqual(
      kindsOf({
        week,
        before: week
      }),
      [SignalKind.SCREEN_TIME_STEADY, SignalKind.TOP_CATEGORIES]
    );
  });

  it("names the category behind most of a rise", () => {
    const signals = findSignals({
      usage: weekOf({
        hours: {
          development: FLAT,
          gaming: [2, 2, 2, 2, 2, 2, 2]
        }
      }),
      before: weekOf({
        hours: {
          development: FLAT,
          gaming: [1, 1, 1, 1, 1, 1, 1]
        }
      }),
      rules: MONDAY_WEEK
    });
    assert.equal(
      sentenceOf({
        signal: signals[0] ?? assert.fail("no signal"),
        span: Span.WEEK
      }),
      "Screen time was 1 hour a day higher than the week before (20%), averaging 6 hours a day; main reason: gaming apps (+1 hour a day, +100%)"
    );
  });

  it("never blames tools or uncategorized apps", () => {
    const [signal] = findSignals({
      usage: weekOf({
        hours: {
          development: FLAT,
          tools: FLAT
        }
      }),
      before: weekOf({
        hours: {
          development: FLAT
        }
      }),
      rules: MONDAY_WEEK
    });
    assert.ok(signal?.kind === SignalKind.SCREEN_TIME_CHANGE);
    assert.equal(signal.driver, null);
  });

  it("ignores a large share of very little time", () => {
    const kinds = kindsOf({
      week: weekOf({
        hours: {
          development: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3]
        }
      }),
      before: weekOf({
        hours: {
          development: [0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1]
        }
      })
    });
    assert.deepEqual(kinds, [SignalKind.SCREEN_TIME_STEADY, SignalKind.TOP_CATEGORIES]);
  });

  it("finds a midweek spike but not a busy stretch", () => {
    assert.ok(
      kindsOf({
        week: weekOf({
          hours: {
            video: [3, 3, 8, 3, 3, 3, 3]
          }
        })
      }).includes(SignalKind.DAILY_OUTLIER)
    );
    assert.ok(
      !kindsOf({
        week: weekOf({
          hours: {
            video: [3, 3, 8, 7.5, 3, 3, 3]
          }
        })
      }).includes(SignalKind.DAILY_OUTLIER)
    );
  });

  it("tells a busy Saturday once, as the strongest signal", () => {
    const kinds = kindsOf({
      week: weekOf({
        hours: {
          gaming: [2, 2, 2, 2, 2, 9, 3]
        }
      })
    });
    const weekendKinds = [SignalKind.WEEKEND_VERSUS_WEEKDAYS, SignalKind.DAILY_OUTLIER, SignalKind.START_VERSUS_END];
    assert.equal(kinds.filter(kind => weekendKinds.some(weekendKind => weekendKind === kind)).length, 1);
  });

  it("finds a rising streak with one small dip", () => {
    const signals = findSignals({
      usage: weekOf({
        hours: {
          video: [2, 2.5, 2.4, 3, 3.5, 1, 1]
        }
      }),
      before: null,
      rules: MONDAY_WEEK
    });
    const streak = signals.find(signal => signal.kind === SignalKind.RISING_STREAK);
    assert.equal(
      sentenceOf({
        signal: streak ?? assert.fail("no streak"),
        span: Span.WEEK
      }),
      "Screen time rose for 5 days, from Monday, December 7 to Friday, December 11, by 75% in total"
    );
  });

  it("breaks a streak at a second dip or a deep one", () => {
    const twoDips = weekOf({
      hours: {
        video: [2, 2.5, 2.4, 2.4, 3.5, 1, 1]
      }
    });
    const deepDip = weekOf({
      hours: {
        video: [2, 2.5, 1.9, 3, 3.5, 1, 1]
      }
    });
    assert.ok(!kindsOf({ week: twoDips }).includes(SignalKind.RISING_STREAK));
    assert.ok(!kindsOf({ week: deepDip }).includes(SignalKind.RISING_STREAK));
  });

  it("reports opens of a category that was not opened last week", () => {
    const signals = findSignals({
      usage: weekOf({
        hours: {
          development: FLAT,
          social: FLAT
        },
        opens: {
          social: 40
        }
      }),
      before: weekOf({
        hours: {
          development: FLAT
        }
      }),
      rules: MONDAY_WEEK
    });
    const opens = signals.find(signal => signal.kind === SignalKind.CATEGORY_OPENS_CHANGE);
    assert.match(
      sentenceOf({
        signal: opens ?? assert.fail("no opens"),
        span: Span.WEEK
      }),
      /opened 40 times more than the week before \(none the week before\)/u
    );
  });

  it("compares nothing in a week that was measured in part", () => {
    const week = weekOf({
      hours: {
        gaming: [0, 0, 0, 1, 2, 9, 9]
      },
      measured: {
        from: dayKeySchema.parse("2026-12-10"),
        to: dayKeySchema.parse("2026-12-31")
      }
    });
    const before = weekOf({
      hours: {
        gaming: FLAT
      },
      weekStart: LAST_WEEK_START
    });
    assert.equal(week.period.first, WEEK_START);
    assert.deepEqual(
      kindsOf({
        week,
        before
      }),
      [SignalKind.TOP_CATEGORIES]
    );
  });
});

describe("findSignals of other spans", () => {
  it("sets a day against the day before, with no daily averages and no signal that needs more days", () => {
    const signals = findSignals({
      usage: usageOf({
        span: Span.DAY,
        day: DAY,
        hours: {
          development: 4,
          gaming: 2
        }
      }),
      before: usageOf({
        span: Span.DAY,
        day: DAY_BEFORE,
        hours: {
          development: 4,
          gaming: 1
        }
      }),
      rules: MONDAY_WEEK
    });
    assert.deepEqual(
      signals.map(signal => signal.kind),
      [SignalKind.SCREEN_TIME_CHANGE, SignalKind.CATEGORY_TIME_CHANGE, SignalKind.TOP_CATEGORIES]
    );
    assert.equal(
      sentenceOf({
        signal: signals[0] ?? assert.fail("no signal"),
        span: Span.DAY
      }),
      "Screen time was 1 hour higher than the day before (20%), averaging 6 hours; main reason: gaming apps (+1 hour, +100%)"
    );
  });

  it("finds a spike in a month and names its date", () => {
    const hours = Array.from({ length: 31 }, (_, i) => (i === 14 ? 9 : 3));
    const signals = findSignals({
      usage: usageOf({
        span: Span.MONTH,
        day: dayKeySchema.parse("2026-12-01"),
        hours: {
          video: hours
        }
      }),
      before: null,
      rules: MONDAY_WEEK
    });
    const outlier = signals.find(signal => signal.kind === SignalKind.DAILY_OUTLIER);
    assert.match(
      sentenceOf({
        signal: outlier ?? assert.fail("no spike"),
        span: Span.MONTH
      }),
      /^Screen time spiked to 9 hours on Tuesday, December 15, .* above the month's average/u
    );
    assert.ok(!signals.some(signal => signal.kind === SignalKind.START_VERSUS_END));
  });

  it("sets a year against the year before by its daily average, though the years differ in length", () => {
    const year = usageOf({
      span: Span.YEAR,
      day: dayKeySchema.parse("2024-06-01"),
      hours: {
        development: 4
      }
    });
    const before = usageOf({
      span: Span.YEAR,
      day: dayKeySchema.parse("2023-06-01"),
      hours: {
        development: 4
      }
    });
    assert.equal(year.days.length, 366);
    assert.deepEqual(
      kindsOf({
        week: year,
        before
      }),
      [SignalKind.SCREEN_TIME_STEADY, SignalKind.TOP_CATEGORIES]
    );
  });

  it("writes the prompt in the words of the span", () => {
    const prompt = buildPrompt({
      span: Span.MONTH,
      isOver: true,
      signals: findSignals({
        usage: usageOf({
          span: Span.MONTH,
          day: dayKeySchema.parse("2026-11-01"),
          hours: {
            development: 4
          }
        }),
        before: null,
        rules: MONDAY_WEEK
      })
    });
    assert.match(prompt, /You write the recap of one month/u);
    assert.match(prompt, /- Most used categories: development \(100% of all time, 4 hours a day\)\nAnswer/u);
    assert.doesNotMatch(prompt, /week/u);
  });

  it("asks for words about the start only while the period goes on", () => {
    function promptOf(isOver: boolean) {
      return buildPrompt({
        span: Span.DAY,
        isOver,
        signals: []
      });
    }

    assert.match(promptOf(false), /The day is still going on: say "so far"/u);
    assert.doesNotMatch(promptOf(true), /still going on/u);
  });
});
