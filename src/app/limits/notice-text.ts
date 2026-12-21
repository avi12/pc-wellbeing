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

/** The notification that goes with a notice */
export function noticeText({ appName, notice }: { appName: string; notice: Notice }) {
  switch (notice.kind) {
    case NoticeKind.LIMIT_NEAR:
      return {
        title: `${durationInWords(notice.remaining)} left for ${appName}`,
        body: "After that, it is paused for the rest of the day."
      } satisfies TrayNotice;
    case NoticeKind.LIMIT_REACHED:
      return {
        title: `${appName} is paused`,
        body: "Its timer ran out. It starts again at midnight, or you can change the timer."
      } satisfies TrayNotice;
    case NoticeKind.FOCUS:
      return {
        title: `${appName} is paused`,
        body: "Focus mode is on."
      } satisfies TrayNotice;
    case NoticeKind.REMINDER:
      return {
        title: `${durationInWords(notice.milliseconds)} in ${appName}`,
        body: "Is it still working for you?"
      } satisfies TrayNotice;
  }
}
