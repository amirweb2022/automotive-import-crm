const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
const arabicDigits = "٠١٢٣٤٥٦٧٨٩";

export function normalizeMoneyInput(value: string): string {
  return value
    .replace(/[۰-۹]/g, digit => String(persianDigits.indexOf(digit)))
    .replace(/[٠-٩]/g, digit => String(arabicDigits.indexOf(digit)))
    .replace(/[٬,]/g, "")
    .replace(/٫/g, ".");
}

export function formatMoneyInput(value: string): string {
  const normalized = normalizeMoneyInput(value).replace(/[^0-9.]/g, "");
  const decimalAt = normalized.indexOf(".");
  const whole = (decimalAt < 0 ? normalized : normalized.slice(0, decimalAt)).replace(/^0+(?=\d)/, "");
  const fraction = decimalAt < 0 ? null : normalized.slice(decimalAt + 1).replace(/\./g, "").slice(0, 4);
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const digits = /[۰-۹]/.test(value) ? persianDigits : /[٠-٩]/.test(value) ? arabicDigits : "0123456789";
  const localize = (part: string) => part.replace(/\d/g, digit => digits[Number(digit)]);
  const decimalSeparator = value.includes("٫") ? "٫" : ".";
  return `${localize(grouped)}${fraction === null ? "" : `${decimalSeparator}${localize(fraction)}`}`;
}

export function moneyInputCaret(value: string, logicalCharacters: number): number {
  if (logicalCharacters <= 0) return 0;
  let seen = 0;
  for (let index = 0; index < value.length; index++) {
    if (/[0-9۰-۹٠-٩.٫]/.test(value[index])) seen++;
    if (seen >= logicalCharacters) return index + 1;
  }
  return value.length;
}
