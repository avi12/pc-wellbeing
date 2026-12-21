import { durationInWords } from "#src/core/duration.ts";
import { NoticeKind } from "#src/core/limits/verdict.ts";
import type { Notice } from "#src/core/limits/verdict.ts";
import { z } from "#src/core/zod.ts";

/** A notification as the tray shows it: a line in bold and the text under it */
const trayNoticeSchema = z
  .object({
    title: z.string().min(1),
    body: z.string()
  })
  .readonly();

export type TrayNotice = z.infer<typeof trayNoticeSchema>;

/** How each kind of notice is worded, from the app's name and the notice itself */
const NOTICE_TEXTS: { [Kind in NoticeKind]: (source: { appName: string; notice: Notice<Kind> }) => TrayNotice } = {
  [NoticeKind.LIMIT_NEAR]: ({ appName, notice }) => ({
    title: `${durationInWords(notice.remaining)} left for ${appName}`,
    body: "After that, it is paused for the rest of the day."
  }),
  [NoticeKind.LIMIT_REACHED]: ({ appName }) => ({
    title: `${appName} is paused`,
    body: "Its timer ran out. It starts again at midnight, or you can change the timer."
  }),
  [NoticeKind.FOCUS]: ({ appName }) => ({
    title: `${appName} is paused`,
    body: "Focus mode is on."
  }),
  [NoticeKind.REMINDER]: ({ appName, notice }) => ({
    title: `${durationInWords(notice.milliseconds)} in ${appName}`,
    body: "Is it still working for you?"
  })
};

/** The notification that goes with a notice */
export function noticeText<Kind extends NoticeKind>(source: { appName: string; notice: Notice<Kind> }) {
  return NOTICE_TEXTS[source.notice.kind](source);
}
