import { z } from "zod";

/** Accept blank optional text as null while preserving omitted fields in partial updates. */
export function optionalText(maxLength: number, missingAsNull = false) {
  const schema = z.preprocess(
    (value) => value === undefined && missingAsNull ? null : typeof value === "string" && value.trim() === "" ? null : value,
    z.string().trim().max(maxLength).nullable().optional(),
  );
  return missingAsNull ? schema.default(null) : schema;
}

/** An optional non-null text field treats a blank edit control as an omitted patch value. */
export function optionalNonEmptyText(maxLength: number) {
  return z.preprocess(
    (value) => typeof value === "string" && value.trim() === "" ? undefined : value,
    z.string().trim().min(1).max(maxLength).optional(),
  );
}

/** Optional query and filter controls commonly submit an empty value instead of omitting the key. */
export function optionalQuery<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => value === "" ? undefined : value, schema.optional());
}

/** An optional non-null date control treats a blank edit value as an omitted patch field. */
export function optionalDate<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => value === "" ? undefined : value,
    schema.optional(),
  );
}

/** A nullable optional date control treats a blank value as a request to clear it. */
export function optionalNullableDate<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => value === "" ? null : value,
    schema.nullable().optional(),
  );
}
