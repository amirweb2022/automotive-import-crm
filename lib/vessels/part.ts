const maxPartNumber = 9_223_372_036_854_775_807n;

export function normalizePartNumber(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" && typeof value !== "number") {
    throw new Error("شماره پارت باید عدد صحیح مثبت باشد.");
  }
  const normalized = String(value)
    .normalize("NFKC")
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .trim();
  if (!normalized) return null;
  if (!/^\d+$/.test(normalized)) throw new Error("شماره پارت باید عدد صحیح مثبت باشد.");
  const part = BigInt(normalized);
  if (part <= 0n || part > maxPartNumber) {
    throw new Error("شماره پارت باید عدد صحیح مثبت و در محدوده مجاز باشد.");
  }
  return part.toString();
}

export function formatPart(value: string | number | bigint | null | undefined): string {
  if (value === null || value === undefined || value === "") return "تعیین نشده";
  return `پارت ${BigInt(value).toLocaleString("fa-IR")}`;
}
