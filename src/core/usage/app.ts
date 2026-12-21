import { categorySchema } from "#src/core/categories/category.ts";
import { wordsSchema } from "#src/core/insights/summary.ts";
import { appRulesSchema } from "#src/core/limits/app-rules.ts";
import { z } from "#src/core/zod.ts";

import { appIdSchema, executablePathSchema, iconPathSchema } from "./app-id.ts";

/** An app as it was seen: what its executable and package say about it */
export const seenAppSchema = z
  .object({
    id: appIdSchema,
    name: wordsSchema,
    path: executablePathSchema,
    /** Its icon, or null for an app that has none */
    icon: iconPathSchema.nullable()
  })
  .readonly();

export type SeenApp = z.infer<typeof seenAppSchema>;

/** An app as it was seen, and what the user decided about it */
export const appSchema = seenAppSchema
  .unwrap()
  .extend({
    category: categorySchema,
    rules: appRulesSchema
  })
  .readonly();

export type App = z.infer<typeof appSchema>;
