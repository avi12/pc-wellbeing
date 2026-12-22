import { z } from "#src/core/zod.ts";

// Schema pieces both AI writers build their wire messages from. What goes out
// is strict, so nothing unchecked is sent; what comes back is lenient, so a
// field the other side changes reads as missing, not as a broken reply

/** A field read from a reply: one that is missing or does not fit reads as undefined */
export function lenient<T extends z.ZodType>(schema: T) {
  return schema.optional().catch(undefined);
}

/** A list read from a reply, whose items that do not fit `schema` are left out */
export function knownItems<T extends z.ZodType>(schema: T) {
  return z
    .array(z.unknown())
    .catch([])
    .transform(items => items.flatMap(item => schema.safeParse(item).data ?? []));
}

/** A field sent with one value only: left out, it is filled in; any other value is refused */
export function fixed<const Value extends string | number | boolean>(value: Value) {
  return z.literal(value).default(value);
}
