import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { guessCategory } from "#src/core/categories/app-catalog.ts";
import { Category } from "#src/core/categories/category.ts";
import { durationInWords, HOUR_MS, MINUTE_MS, shortDuration } from "#src/core/duration.ts";
import { parseSummary } from "#src/core/insights/summary.ts";
import { buildReport } from "#src/core/report/report.ts";
import { duePeriod, isNoticeFresh, nextReportTime } from "#src/core/report/schedule.ts";
import { executablePathSchema } from "#src/core/usage/app-id.ts";
import { periodOf } from "#src/core/usage/span/span-tools.ts";
import { Span } from "#src/core/usage/span/spans.ts";
import { weekRulesOf, weekStartOf } from "#src/core/usage/week.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { categoryOf, MONDAY_WEEK, usageOf, weekOf } from "#test/support/weeks.ts";

describe("weeks", () => {
  it("follow the region", () => {
    assert.deepEqual(weekRulesOf("he-IL"), {
      firstDay: 0,
      weekendDays: [5, 6]
    });
    assert.deepEqual(weekRulesOf("de-DE"), {
      firstDay: 1,
      weekendDays: [6, 0]
    });
    assert.equal(
      weekStartOf({
        date: Temporal.PlainDate.from("2026-12-20"),
        rules: weekRulesOf("he-IL")
      }),
      "2026-12-20"
    );
    assert.equal(
      weekStartOf({
        date: Temporal.PlainDate.from("2026-12-20"),
        rules: weekRulesOf("de-DE")
      }),
      "2026-12-14"
    );
  });

  it("are due at 11:00 on the first day of the next one, and stay due", () => {
    assert.equal(
      duePeriod({
        span: Span.WEEK,
        now: Temporal.ZonedDateTime.from("2026-12-14T10:59[Europe/Berlin]"),
        rules: MONDAY_WEEK
      }).first,
      "2026-11-30"
    );
    assert.equal(
      duePeriod({
        span: Span.WEEK,
        now: Temporal.ZonedDateTime.from("2026-12-14T11:00[Europe/Berlin]"),
        rules: MONDAY_WEEK
      }).first,
      "2026-12-07"
    );
    assert.equal(
      duePeriod({
        span: Span.WEEK,
        now: Temporal.ZonedDateTime.from("2026-12-19T23:00[Europe/Berlin]"),
        rules: MONDAY_WEEK
      }).first,
      "2026-12-07"
    );
  });

  it("schedule any span the same way: a month's report comes on the next month's first day", () => {
    const now = Temporal.ZonedDateTime.from("2026-12-01T10:00[Europe/Berlin]");
    assert.deepEqual(
      duePeriod({
        span: Span.MONTH,
        now,
        rules: MONDAY_WEEK
      }),
      {
        span: Span.MONTH,
        first: "2026-10-01",
        last: "2026-10-31"
      }
    );
    assert.equal(
      nextReportTime({
        span: Span.MONTH,
        now,
        rules: MONDAY_WEEK
      }).toString(),
      "2026-12-01T11:00:00+01:00[Europe/Berlin]"
    );
    assert.equal(
      duePeriod({
        span: Span.DAY,
        now: Temporal.ZonedDateTime.from("2026-12-21T11:00[Europe/Berlin]"),
        rules: MONDAY_WEEK
      }).first,
      "2026-12-20"
    );
  });

  it("are announced for three days", () => {
    assert.ok(
      isNoticeFresh({
        now: Temporal.ZonedDateTime.from("2026-12-16T23:00[Europe/Berlin]"),
        period: periodOf({
          span: Span.WEEK,
          day: dayKeySchema.parse("2026-12-07"),
          rules: MONDAY_WEEK
        })
      })
    );
    assert.ok(
      !isNoticeFresh({
        now: Temporal.ZonedDateTime.from("2026-12-17T00:00[Europe/Berlin]"),
        period: periodOf({
          span: Span.WEEK,
          day: dayKeySchema.parse("2026-12-07"),
          rules: MONDAY_WEEK
        })
      })
    );
  });
});

describe("buildReport", () => {
  const week = weekOf({
    hours: {
      development: [4, 4, 4, 4, 4, 0, 0],
      gaming: [1, 1, 1, 1, 1, 3, 3],
      browser: [1, 1, 1, 1, 1, 1, 1],
      audio: [0.5, 0, 0, 0, 0, 0, 0]
    },
    opens: {
      browser: 210,
      gaming: 12
    }
  });

  it("charts the top three categories and folds the rest", () => {
    const report = buildReport({
      usage: week,
      before: null,
      categoryOf,
      rules: MONDAY_WEEK
    });
    assert.deepEqual(
      report.categories.map(({ category }) => category),
      ["development", "gaming", "browser"]
    );
    assert.deepEqual(
      report.bars[0]?.parts.map(part => part / HOUR_MS),
      [4, 1, 1, 0.5]
    );
  });

  it("shows apps of focus categories only, above the minimums", () => {
    const report = buildReport({
      usage: week,
      before: week,
      categoryOf,
      rules: MONDAY_WEEK
    });
    assert.deepEqual(report.focus, ["browser", "gaming"]);
    assert.deepEqual(
      report.topByTime.map(({ appId }) => appId),
      ["gaming", "browser"]
    );
    assert.deepEqual(report.topByOpens, [
      {
        appId: "browser",
        opensPerDay: 30
      }
    ]);
  });

  it("lists each bar's apps of the focus categories, the longest first", () => {
    const report = buildReport({
      usage: week,
      before: null,
      categoryOf,
      rules: MONDAY_WEEK
    });
    assert.deepEqual(report.bars[0]?.apps, [
      {
        appId: "gaming",
        milliseconds: HOUR_MS,
        opens: 12
      },
      {
        appId: "browser",
        milliseconds: HOUR_MS,
        opens: 210
      }
    ]);
    assert.deepEqual(
      report.bars[5]?.apps.map(({ appId, milliseconds }) => [appId, milliseconds / HOUR_MS]),
      [
        ["gaming", 3],
        ["browser", 1]
      ]
    );
  });
});

describe("buildReport of other spans", () => {
  function reportOf({ span, day }: { span: Span; day: string }) {
    return buildReport({
      usage: usageOf({
        span,
        day: dayKeySchema.parse(day),
        hours: {
          gaming: 2,
          browser: 1
        },
        opens: {
          browser: 100
        }
      }),
      before: null,
      categoryOf,
      rules: MONDAY_WEEK
    });
  }

  it("gives a day no bars, its apps over the day, and its opens as they were", () => {
    const report = reportOf({
      span: Span.DAY,
      day: "2026-12-21"
    });
    assert.deepEqual(report.bars, []);
    assert.equal(report.milliseconds, 3 * HOUR_MS);
    assert.deepEqual(
      report.topByTime.map(({ appId, milliseconds }) => [appId, milliseconds / HOUR_MS]),
      [
        ["gaming", 2],
        ["browser", 1]
      ]
    );
    assert.deepEqual(report.topByOpens, [
      {
        appId: "browser",
        opensPerDay: 100
      }
    ]);
  });

  it("gives a month a bar a day and its opens a day", () => {
    const report = reportOf({
      span: Span.MONTH,
      day: "2026-02-10"
    });
    assert.equal(report.bars.length, 28);
    assert.deepEqual(
      report.bars[27]?.parts.map(part => part / HOUR_MS),
      [2, 1, 0]
    );
    assert.deepEqual(report.topByOpens, [
      {
        appId: "browser",
        opensPerDay: 4
      }
    ]);
  });

  it("gives a year a bar a month, each adding up its days", () => {
    const report = reportOf({
      span: Span.YEAR,
      day: "2026-06-01"
    });
    assert.equal(report.bars.length, 12);
    assert.equal(report.bars[1]?.span, Span.MONTH);
    assert.equal(report.bars[1]?.milliseconds, 28 * 3 * HOUR_MS);
    assert.equal(report.categories.find(({ category }) => category === Category.GAMING)?.average, 2 * HOUR_MS);
  });
});

describe("words", () => {
  it("say durations", () => {
    assert.equal(durationInWords(HOUR_MS + MINUTE_MS), "1 hour, 1 minute");
    assert.equal(durationInWords(2 * HOUR_MS), "2 hours");
    assert.equal(durationInWords(1), "less than 1 minute");
    assert.equal(durationInWords(0), "no time");
    assert.equal(shortDuration(125 * MINUTE_MS), "2h 5m");
  });

  it("split the model's answer, or refuse it", () => {
    assert.deepEqual(parseSummary(" A steady week.#### Little\nchanged. "), {
      headline: "A steady week.",
      text: "Little changed."
    });
    assert.deepEqual(parseSummary("**A steady week**####__Little__ changed"), {
      headline: "A steady week",
      text: "Little changed"
    });
    assert.equal(parseSummary("No separator at all."), null);
    assert.equal(parseSummary("####Only text"), null);
    assert.equal(parseSummary("One####two####three"), null);
    assert.equal(parseSummary(`Long####${"word ".repeat(60)}`), null);
  });
});

describe("guessCategory", () => {
  it("knows apps by name and games by folder", () => {
    assert.equal(
      guessCategory(executablePathSchema.parse(String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`)),
      Category.BROWSER
    );
    assert.equal(
      guessCategory(executablePathSchema.parse(String.raw`D:\SteamLibrary\steamapps\common\Hades II\Ship\Hades2.exe`)),
      Category.GAMING
    );
    assert.equal(guessCategory(executablePathSchema.parse(String.raw`C:\Tools\mystery.exe`)), Category.UNKNOWN);
  });
});
