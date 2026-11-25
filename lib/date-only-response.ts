const DATE_FIELDS = new Set([
  "incurredAt", "paidAt", "estimatedArrivalAt", "handedOverAt", "previousValue", "newValue",
  "estimatedDepartureAt", "actualDepartureAt", "plannedDepartureAt", "actualArrivalAt",
]);

export function dateOnlyResponseValue<T>(value: T): T {
  if (Array.isArray(value)) return value.map(dateOnlyResponseValue) as T;
  if (!value || typeof value !== "object") return value;
  if (value instanceof Date) return value;
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [
    key,
    DATE_FIELDS.has(key) && entry instanceof Date ? entry.toISOString().slice(0, 10)
      : DATE_FIELDS.has(key) && typeof entry === "string" && /^\d{4}-\d{2}-\d{2}T/.test(entry) ? entry.slice(0, 10)
        : dateOnlyResponseValue(entry),
  ])) as T;
}

export function dateOnlyJsonResponse<T>(data: T, init?: ResponseInit) {
  return Response.json({ data: dateOnlyResponseValue(data) }, init);
}
