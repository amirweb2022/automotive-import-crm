/** Read JSON responses without throwing when a handler/proxy returns no body. */
export async function readJsonResponse<T = unknown>(response: Response): Promise<T | null> {
  const text = await response.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/** Prisma Decimal#toString preserves the stored decimal digits without JS number conversion. */
export function decimalDTO(value: { toString(): string }): string {
  return value.toString();
}
