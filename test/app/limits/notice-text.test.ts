import assert from "node:assert/strict";
import { test } from "node:test";

import { noticeText } from "#src/app/limits/notice-text.ts";
import { MINUTE_MS } from "#src/core/duration.ts";
import { NoticeKind } from "#src/core/limits/verdict.ts";

const APP_NAME = "Discord";

test("each kind of notice is worded from its own fields", () => {
  assert.match(
    noticeText({
      appName: APP_NAME,
      notice: {
        kind: NoticeKind.LIMIT_NEAR,
        remaining: 5 * MINUTE_MS
      }
    }).title,
    /left for Discord$/v
  );
  assert.equal(
    noticeText({
      appName: APP_NAME,
      notice: {
        kind: NoticeKind.FOCUS
      }
    }).body,
    "Focus mode is on."
  );
  assert.match(
    noticeText({
      appName: APP_NAME,
      notice: {
        kind: NoticeKind.REMINDER,
        milliseconds: 15 * MINUTE_MS
      }
    }).title,
    / in Discord$/v
  );
});
