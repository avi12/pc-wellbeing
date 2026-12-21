import assert from "node:assert/strict";
import { test } from "node:test";

import { MINUTE_MS } from "#src/core/duration.ts";
import { minutesSchema, NO_RULES } from "#src/core/limits/app-rules.ts";
import type { AppRules } from "#src/core/limits/app-rules.ts";
import { judge, NoticeKind } from "#src/core/limits/verdict.ts";

/** One more second in an app, after `minutes` today and in this session */
function judgeAt({
  minutes,
  rules,
  isFocusOn = false
}: {
  minutes: number;
  rules: Partial<AppRules>;
  isFocusOn?: boolean;
}) {
  const progress = {
    before: minutes * MINUTE_MS - 1000,
    now: minutes * MINUTE_MS
  };
  return judge({
    rules: {
      ...NO_RULES,
      ...rules
    },
    today: progress,
    session: progress,
    isFocusOn
  });
}

test("a timer warns at five minutes and at one, then pauses the app", () => {
  const rules = { limitMinutes: minutesSchema.parse(30) };
  assert.equal(
    judgeAt({
      minutes: 24,
      rules
    }).notice,
    null
  );
  assert.deepEqual(
    judgeAt({
      minutes: 25,
      rules
    }).notice,
    {
      kind: NoticeKind.LIMIT_NEAR,
      remaining: 5 * MINUTE_MS
    }
  );
  assert.deepEqual(
    judgeAt({
      minutes: 29,
      rules
    }).notice,
    {
      kind: NoticeKind.LIMIT_NEAR,
      remaining: MINUTE_MS
    }
  );
  assert.equal(
    judgeAt({
      minutes: 29,
      rules
    }).isPaused,
    false
  );
  assert.equal(
    judgeAt({
      minutes: 30,
      rules
    }).isPaused,
    true
  );
});

test("focus mode pauses only the apps marked for it", () => {
  assert.equal(
    judgeAt({
      minutes: 1,
      rules: {
        isDistracting: true
      },
      isFocusOn: true
    }).isPaused,
    true
  );
  assert.equal(
    judgeAt({
      minutes: 1,
      rules: {},
      isFocusOn: true
    }).isPaused,
    false
  );
  assert.equal(
    judgeAt({
      minutes: 1,
      rules: {
        isDistracting: true
      }
    }).isPaused,
    false
  );
});

test("a reminder comes every fifteen minutes of one session", () => {
  const rules = { hasReminders: true };
  assert.equal(
    judgeAt({
      minutes: 14,
      rules
    }).notice,
    null
  );
  assert.deepEqual(
    judgeAt({
      minutes: 30,
      rules
    }).notice,
    {
      kind: NoticeKind.REMINDER,
      milliseconds: 30 * MINUTE_MS
    }
  );
});
