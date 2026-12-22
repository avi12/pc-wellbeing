import type { MonthView, YearPicker } from "#src/app/usage/month-view.ts";
import type { ScreenTimeView } from "#src/app/wellbeing/screen-time-view.ts";
import { categorySchema } from "#src/core/categories/category.ts";
import type { LocaleName } from "#src/core/display-locale.ts";
import { isoTimeSchema } from "#src/core/duration.ts";
import type { IsoTime } from "#src/core/duration.ts";
import { summarySourceSchema } from "#src/core/insights/summary-source.ts";
import type { SummarySource } from "#src/core/insights/summary-source.ts";
import type { Summary } from "#src/core/insights/summary.ts";
import { appRuleChangesSchema } from "#src/core/limits/app-rules.ts";
import type { ModelState } from "#src/core/model-status.ts";
import type { Report } from "#src/core/report/report.ts";
import type { UpdateState } from "#src/core/update-status.ts";
import { appIdSchema } from "#src/core/usage/app-id.ts";
import { appSchema } from "#src/core/usage/app.ts";
import { spanSchema } from "#src/core/usage/span/spans.ts";
import { usageTotalsSchema } from "#src/core/usage/week-usage.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";

export type { ScreenTimeView };

/** The name of the one state the host sends the window */
export const VIEW_NAME = "wellbeing";

export const ActionKind = {
  SHOW_PERIOD: "showPeriod",
  SHOW_MONTH: "showMonth",
  REWRITE_SUMMARY: "rewriteSummary",
  INSTALL_MODEL: "installModel",
  CANCEL_INSTALL: "cancelInstall",
  SET_CATEGORY: "setCategory",
  SET_RULES: "setRules",
  SET_FOCUS: "setFocus",
  TAKE_BREAK: "takeBreak",
  SET_INSIGHTS: "setInsights",
  SET_AI_SUMMARIES: "setAiSummaries",
  SET_SUMMARY_SOURCE: "setSummarySource",
  SET_AUTOSTART: "setAutostart",
  SET_AUTO_UPDATE: "setAutoUpdate",
  CHECK_FOR_UPDATE: "checkForUpdate",
  RESTART_TO_UPDATE: "restartToUpdate",
  QUIT: "quit"
} as const;

/** What the window asks of the host */
export const actionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal(ActionKind.SHOW_PERIOD),
    span: spanSchema,
    /** Any day of the period to show */
    day: dayKeySchema
  }),
  z.object({
    kind: z.literal(ActionKind.SHOW_MONTH),
    monthStart: dayKeySchema
  }),
  z.object({ kind: z.literal(ActionKind.REWRITE_SUMMARY) }),
  z.object({ kind: z.literal(ActionKind.INSTALL_MODEL) }),
  z.object({ kind: z.literal(ActionKind.CANCEL_INSTALL) }),
  z.object({
    kind: z.literal(ActionKind.SET_CATEGORY),
    appId: appIdSchema,
    category: categorySchema
  }),
  z.object({
    kind: z.literal(ActionKind.SET_RULES),
    appId: appIdSchema,
    // Only what changed: the window's view can be a click behind
    changes: appRuleChangesSchema
  }),
  z.object({
    kind: z.literal(ActionKind.SET_FOCUS),
    isOn: z.boolean()
  }),
  z.object({ kind: z.literal(ActionKind.TAKE_BREAK) }),
  z.object({
    kind: z.literal(ActionKind.SET_INSIGHTS),
    isEnabled: z.boolean()
  }),
  z.object({
    kind: z.literal(ActionKind.SET_SUMMARY_SOURCE),
    source: summarySourceSchema
  }),
  z.object({
    kind: z.literal(ActionKind.SET_AI_SUMMARIES),
    isOn: z.boolean()
  }),
  z.object({
    kind: z.literal(ActionKind.SET_AUTOSTART),
    isEnabled: z.boolean()
  }),
  z.object({
    kind: z.literal(ActionKind.SET_AUTO_UPDATE),
    isOn: z.boolean()
  }),
  z.object({ kind: z.literal(ActionKind.CHECK_FOR_UPDATE) }),
  z.object({ kind: z.literal(ActionKind.RESTART_TO_UPDATE) }),
  z.object({ kind: z.literal(ActionKind.QUIT) })
]);

export type Action = z.infer<typeof actionSchema>;

export type ActionKind = Action["kind"];

/** One kind of action, with its own fields */
export type ActionOf<Kind extends ActionKind> = Extract<Action, { kind: Kind }>;

/** Sends an action to the host */
export type Act = (action: Action) => Promise<void>;

/** One app on the apps page */
const appViewSchema = appSchema
  .unwrap()
  .omit({ path: true })
  .extend({
    /** Time in the last four weeks */
    milliseconds: usageTotalsSchema.unwrap().shape.milliseconds
  })
  .readonly();

export type AppView = z.infer<typeof appViewSchema>;

/** The weekly report of the week on the screen time page */
export interface WeeklyView {
  readonly report: Report;
  readonly summary: Summary | null;
  readonly isCurrentWeek: boolean;
  readonly isWriting: boolean;
  readonly hasWriteFailed: boolean;
  readonly nextReportTime: IsoTime;
  readonly isEnabled: boolean;
}

const focusViewSchema = z
  .object({
    isOn: z.boolean(),
    /** When the break ends, or null without one */
    breakEnd: isoTimeSchema.nullable()
  })
  .readonly();

export type FocusView = z.infer<typeof focusViewSchema>;

/** The state the window renders; its words are the window's own */
export interface ViewState {
  readonly focusRequest: number;
  readonly today: DayKey;
  readonly firstDay: DayKey;
  /** The locale dates and times are shown in */
  readonly locale: LocaleName;
  /** Counts up each time the host asks the window to show the screen time page */
  readonly screenTimeRequest: number;
  /** The day, week, month or year on the screen time page, set against the one before */
  readonly screenTime: ScreenTimeView;
  /** The calendar's month: its days with their screen time, and the busiest */
  readonly month: MonthView;
  /** The calendar's month and year pickers */
  readonly yearPicker: YearPicker;
  readonly isWeeklyReportOn: boolean;
  readonly apps: readonly AppView[];
  readonly focus: FocusView;
  readonly model: ModelState;
  /** Whether an AI writes the weekly summary; opt in */
  readonly isAiSummaryOn: boolean;
  readonly summarySource: SummarySource;
  readonly isAutostartEnabled: boolean;
  /** Where keeping the app current stands */
  readonly update: UpdateState;
}
