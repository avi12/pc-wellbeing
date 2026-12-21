import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { guessCategory } from "#src/core/categories/app-catalog.ts";
import { Category } from "#src/core/categories/category.ts";
import { durationInWords, HOUR_MS, MINUTE_MS, shortDuration } from "#src/core/duration.ts";
import { parseSummary } from "#src/core/insights/summary.ts";
import { buildReport } from "#src/core/report/report.ts";
import { dueWeek, isNoticeFresh } from "#src/core/report/schedule.ts";
import { executablePathSchema } from "#src/core/usage/app-id.ts";
import { weekRulesOf, weekStartOf } from "#src/core/usage/week.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import { categoryOf, MONDAY_WEEK, weekOf } from "#test/support/weeks.ts";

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
      dueWeek({
        now: Temporal.ZonedDateTime.from("2026-12-14T10:59[Europe/Berlin]"),
        rules: MONDAY_WEEK
      }),
      "2026-11-30"
    );
    assert.equal(
      dueWeek({
        now: Temporal.ZonedDateTime.from("2026-12-14T11:00[Europe/Berlin]"),
        rules: MONDAY_WEEK
      }),
      "2026-12-07"
    );
    assert.equal(
      dueWeek({
        now: Temporal.ZonedDateTime.from("2026-12-19T23:00[Europe/Berlin]"),
        rules: MONDAY_WEEK
      }),
      "2026-12-07"
    );
  });

  it("are announced for three days", () => {
    assert.ok(
      isNoticeFresh({
        now: Temporal.ZonedDateTime.from("2026-12-16T23:00[Europe/Berlin]"),
        nextWeekStart: dayKeySchema.parse("2026-12-14")
      })
    );
    assert.ok(
      !isNoticeFresh({
        now: Temporal.ZonedDateTime.from("2026-12-17T00:00[Europe/Berlin]"),
        nextWeekStart: dayKeySchema.parse("2026-12-14")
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
      week,
      before: null,
      categoryOf
    });
    assert.deepEqual(
      report.categories.map(({ category }) => category),
      ["development", "gaming", "browser"]
    );
    assert.deepEqual(
      report.days[0]?.parts.map(part => part / HOUR_MS),
      [4, 1, 1, 0.5]
    );
    assert.equal(report.changeShare, null);
  });

  it("shows apps of focus categories only, above the minimums", () => {
    const report = buildReport({
      week,
      before: week,
      categoryOf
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
    assert.equal(report.changeShare, 0);
  });

  it("lists each day's apps of the focus categories, the longest first", () => {
    const report = buildReport({
      week,
      before: null,
      categoryOf
    });
    assert.deepEqual(report.days[0]?.apps, [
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
      report.days[5]?.apps.map(({ appId, milliseconds }) => [appId, milliseconds / HOUR_MS]),
      [
        ["gaming", 3],
        ["browser", 1]
      ]
    );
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
