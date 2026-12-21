import { MINUTE_MS } from "#src/core/duration.ts";

import type { AppRules } from "./app-rules.ts";

/** What there is to tell the user about the app in front */
export const NoticeKind = {
  LIMIT_NEAR: "limitNear",
  LIMIT_REACHED: "limitReached",
  FOCUS: "focus",
  REMINDER: "reminder"
} as const;

export type NoticeKind = (typeof NoticeKind)[keyof typeof NoticeKind];

/** What each kind of notice carries beside its kind */
interface NoticeFields {
  [NoticeKind.LIMIT_NEAR]: { readonly remaining: number };
  [NoticeKind.LIMIT_REACHED]: object;
  [NoticeKind.FOCUS]: object;
  [NoticeKind.REMINDER]: { readonly milliseconds: number };
}

/** Something to tell the user about the app in front; `Notice<Kind>` is one kind of it */
export type Notice<Kind extends NoticeKind = NoticeKind> = {
  [Each in Kind]: { readonly kind: Each } & NoticeFields[Each];
}[Kind];

/** When Android warns before an app timer runs out */
const WARNINGS_MS: readonly number[] = [5 * MINUTE_MS, MINUTE_MS];
const REMINDER_INTERVAL_MS = 15 * MINUTE_MS;

/** A time that just grew, from the last look to this one */
export interface Progress {
  readonly before: number;
  readonly now: number;
}

function nearLimitNotice({ today, limit }: { today: Progress; limit: number }) {
  const crossed = WARNINGS_MS.find(remaining => {
    const mark = limit - remaining;
    return mark > 0 && today.before < mark && today.now >= mark;
  });
  return crossed === undefined
    ? null
    : ({
        kind: NoticeKind.LIMIT_NEAR,
        remaining: crossed
      } satisfies Notice);
}

function reminderNotice(session: Progress) {
  const marks = Math.floor(session.now / REMINDER_INTERVAL_MS);
  const isNewMark = marks > Math.floor(session.before / REMINDER_INTERVAL_MS);
  return isNewMark
    ? ({
        kind: NoticeKind.REMINDER,
        milliseconds: marks * REMINDER_INTERVAL_MS
      } satisfies Notice)
    : null;
}

/** Decides whether the app in front must go, and what to say about it */
export function judge({
  rules,
  today,
  session,
  isFocusOn
}: {
  rules: AppRules;
  today: Progress;
  session: Progress;
  isFocusOn: boolean;
}) {
  const isPausedByFocus = isFocusOn && rules.isDistracting;
  if (isPausedByFocus) {
    return {
      isPaused: true,
      notice: { kind: NoticeKind.FOCUS } satisfies Notice
    };
  }

  const limit = rules.limitMinutes === null ? Infinity : rules.limitMinutes * MINUTE_MS;
  if (today.now >= limit) {
    return {
      isPaused: true,
      notice: { kind: NoticeKind.LIMIT_REACHED } satisfies Notice
    };
  }

  const limitNotice = nearLimitNotice({
    today,
    limit
  });
  return {
    isPaused: false,
    notice: limitNotice ?? (rules.hasReminders ? reminderNotice(session) : null)
  };
}
