import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { sentenceOf } from "#src/core/insights/sentences.ts";
import { SignalKind } from "#src/core/insights/signals/signal.ts";
import { findSignals } from "#src/core/insights/signals/signals.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { LAST_WEEK_START, MONDAY_WEEK, WEEK_START, weekOf } from "#test/support/weeks.ts";

const FLAT = [4, 4, 4, 4, 4, 4, 4];

function kindsOf({ week, before = null }: { week: ReturnType<typeof weekOf>; before?: typeof week | null }) {
  return findSignals({
    week,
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
      week: weekOf({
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
      sentenceOf(signals[0] ?? assert.fail("no signal")),
      "Screen time was 1 hour a day higher than last week (20%), averaging 6 hours a day; main reason: gaming apps (+1 hour a day, +100%)"
    );
  });

  it("never blames tools or uncategorized apps", () => {
    const [signal] = findSignals({
      week: weekOf({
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
      week: weekOf({
        hours: {
          video: [2, 2.5, 2.4, 3, 3.5, 1, 1]
        }
      }),
      before: null,
      rules: MONDAY_WEEK
    });
    const streak = signals.find(signal => signal.kind === SignalKind.RISING_STREAK);
    assert.equal(
      sentenceOf(streak ?? assert.fail("no streak")),
      "Screen time rose for 5 days, from Monday to Friday, by 75% in total"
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
      week: weekOf({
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
      sentenceOf(opens ?? assert.fail("no opens")),
      /opened 40 times more than last week \(none last week\)/u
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
    assert.equal(week.weekStart, WEEK_START);
    assert.deepEqual(
      kindsOf({
        week,
        before
      }),
      [SignalKind.TOP_CATEGORIES]
    );
  });
});
