import type { MonthView } from "#src/app/usage/month-view.ts";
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
import { appIdSchema } from "#src/core/usage/app-id.ts";
import { appSchema } from "#src/core/usage/app.ts";
import type { DaySummary } from "#src/core/usage/day-usage.ts";
import { usageTotalsSchema } from "#src/core/usage/week-usage.ts";
import { dayKeySchema } from "#src/core/usage/week.ts";
import type { DayKey } from "#src/core/usage/week.ts";
import { z } from "#src/core/zod.ts";

/** The name of the one state the host sends the window */
export const VIEW_NAME = "wellbeing";

export const ActionKind = {
  SELECT_DAY: "selectDay",
  SELECT_WEEK: "selectWeek",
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
  QUIT: "quit"
} as const;

/** What the window asks of the host */
export const actionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal(ActionKind.SELECT_DAY),
    day: dayKeySchema
  }),
  z.object({
    kind: z.literal(ActionKind.SHOW_MONTH),
    monthStart: dayKeySchema
  }),
  z.object({
    kind: z.literal(ActionKind.SELECT_WEEK),
    weekStart: dayKeySchema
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
  z.object({ kind: z.literal(ActionKind.QUIT) })
]);

export type Action = z.infer<typeof actionSchema>;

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

/** A week the report can show */
const weekChoiceSchema = z
  .object({
    weekStart: dayKeySchema,
    isCurrent: z.boolean()
  })
  .readonly();

export type WeekChoice = z.infer<typeof weekChoiceSchema>;

export interface WeeklyView {
  readonly weeks: readonly WeekChoice[];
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
  /** The day on the dashboard */
  readonly day: DaySummary;
  /** The calendar's month: its days with their screen time, and the busiest */
  readonly month: MonthView;
  readonly weekly: WeeklyView;
  readonly apps: readonly AppView[];
  readonly focus: FocusView;
  readonly model: ModelState;
  /** Who writes the weekly summary */
  /** Whether an AI writes the weekly summary; opt in */
  readonly isAiSummaryOn: boolean;
  readonly summarySource: SummarySource;
  readonly isAutostartEnabled: boolean;
}
