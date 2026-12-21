import type { DatabaseSync } from "node:sqlite";

import { guessCategory } from "#src/core/categories/app-catalog.ts";
import { categorySchema } from "#src/core/categories/category.ts";
import type { Category } from "#src/core/categories/category.ts";
import { appRulesSchema, NO_RULES } from "#src/core/limits/app-rules.ts";
import type { AppRuleChanges } from "#src/core/limits/app-rules.ts";
import type { AppId } from "#src/core/usage/app-id.ts";
import { seenAppSchema } from "#src/core/usage/app.ts";
import type { App, SeenApp } from "#src/core/usage/app.ts";
import { z } from "#src/core/zod.ts";

import { Table } from "./database.ts";

const flagSchema = z.number().transform(Boolean);

/** A row of the apps table, read into an app */
const appRowSchema = seenAppSchema
  .unwrap()
  .extend({
    category: categorySchema.nullable().catch(null),
    limitMinutes: appRulesSchema.shape.limitMinutes,
    isDistracting: flagSchema,
    hasReminders: flagSchema
  })
  .transform(
    ({ limitMinutes, isDistracting, hasReminders, category, ...app }) =>
      ({
        ...app,
        // The one the user picked, or else the best guess
        category: category ?? guessCategory(app.path),
        rules: {
          limitMinutes,
          isDistracting,
          hasReminders
        }
      }) satisfies App
  );
const appsSchema = z.array(appRowSchema);

/** Every app ever seen in front, and what the user decided about it */
export function createAppStore(database: DatabaseSync) {
  const columns = `
    id, name, path, icon, category,
    limit_minutes AS limitMinutes, is_distracting AS isDistracting, has_reminders AS hasReminders
  `;
  const upsert = database.prepare(
    `
    INSERT INTO ${Table.APPS} (id, name, path, icon) VALUES (:id, :name, :path, :icon)
    ON CONFLICT (id) DO UPDATE SET name = excluded.name, path = excluded.path, icon = excluded.icon
  `
  );
  const selectAll = database.prepare(`SELECT ${columns} FROM ${Table.APPS}`);
  const selectOne = database.prepare(`SELECT ${columns} FROM ${Table.APPS} WHERE id = :id`);
  const updateCategory = database.prepare(`UPDATE ${Table.APPS} SET category = :category WHERE id = :id`);
  const updateRules = database.prepare(
    `
    UPDATE ${Table.APPS} SET limit_minutes = :limitMinutes, is_distracting = :isDistracting, has_reminders = :hasReminders
    WHERE id = :id
  `
  );

  function find(id: AppId) {
    return appRowSchema.optional().parse(selectOne.get({ id }));
  }

  function rulesOf(id: AppId) {
    return find(id)?.rules ?? NO_RULES;
  }

  return {
    find,
    all() {
      return appsSchema.parse(selectAll.all());
    },
    rulesOf,
    /** Stores an app as it was seen; a name with no words in it is refused here rather than on every read */
    save(app: SeenApp) {
      const { id, name, path, icon } = seenAppSchema.parse(app);
      upsert.run({
        id,
        name,
        path,
        icon
      });
    },
    setCategory({ appId, category }: { appId: AppId; category: Category }) {
      updateCategory.run({
        id: appId,
        category
      });
    },
    /** Changes some of an app's rules and keeps the rest */
    changeRules({ appId, changes }: { appId: AppId; changes: AppRuleChanges }) {
      const rules = {
        ...rulesOf(appId),
        ...changes
      };
      updateRules.run({
        id: appId,
        limitMinutes: rules.limitMinutes,
        isDistracting: Number(rules.isDistracting),
        hasReminders: Number(rules.hasReminders)
      });
    }
  };
}

export type AppStore = ReturnType<typeof createAppStore>;
