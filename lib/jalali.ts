type DateParts = { year: number; month: number; day: number };
type DateTimeParts = DateParts & { hour: number; minute: number };

function parts(formatter: Intl.DateTimeFormat, value: Date) {
  return Object.fromEntries(formatter.formatToParts(value).map(({ type, value: part }) => [type, part]));
}

const persianDate = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
  calendar: "persian", numberingSystem: "latn", timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric",
});
const gregorianDate = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", {
  calendar: "gregory", numberingSystem: "latn", timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric",
});

export function gregorianToJalali(year: number, month: number, day: number): DateParts {
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  const value = parts(persianDate, date);
  return { year: Number(value.year), month: Number(value.month), day: Number(value.day) };
}

export function jalaliToGregorian(year: number, month: number, day: number): DateParts {
  const gregorian = jalaliCivilToGregorian(year, month, day);
  const jalaliMidday = new Date(Date.UTC(gregorian.year, gregorian.month - 1, gregorian.day, 12));
  const value = parts(gregorianDate, jalaliMidday);
  return { year: Number(value.year), month: Number(value.month), day: Number(value.day) };
}

function jalaliCivilToGregorian(year: number, month: number, day: number): DateParts {
  const date = new Date(Date.UTC(year + 621, 2, 20, 12));
  for (let i = 0; i < 3; i++) {
    const value = parts(persianDate, date);
    const difference = Date.UTC(year, month - 1, day) - Date.UTC(Number(value.year), Number(value.month) - 1, Number(value.day));
    if (difference === 0) break;
    date.setUTCDate(date.getUTCDate() + Math.round(difference / 86_400_000));
  }
  const value = parts(persianDate, date);
  if (Number(value.year) !== year || Number(value.month) !== month || Number(value.day) !== day) throw new RangeError("Invalid Jalali calendar date");
  const gregorian = parts(gregorianDate, date);
  return { year: Number(gregorian.year), month: Number(gregorian.month), day: Number(gregorian.day) };
}

export function isJalaliLeapYear(year: number) {
  const start = jalaliToGregorian(year, 1, 1);
  const next = jalaliToGregorian(year + 1, 1, 1);
  return (Date.UTC(next.year, next.month - 1, next.day) - Date.UTC(start.year, start.month - 1, start.day)) / 86_400_000 === 366;
}

export function jalaliPartsToInstant(partsValue: DateTimeParts, timeZone = "Asia/Tehran") {
  if (partsValue.month < 1 || partsValue.month > 12 || partsValue.day < 1 || partsValue.day > 31 || partsValue.hour < 0 || partsValue.hour > 23 || partsValue.minute < 0 || partsValue.minute > 59) {
    throw new RangeError("Invalid Jalali date and time");
  }
  const gregorian = jalaliToGregorian(partsValue.year, partsValue.month, partsValue.day);
  if (gregorianToJalali(gregorian.year, gregorian.month, gregorian.day).year !== partsValue.year || gregorianToJalali(gregorian.year, gregorian.month, gregorian.day).month !== partsValue.month || gregorianToJalali(gregorian.year, gregorian.month, gregorian.day).day !== partsValue.day) {
    throw new RangeError("Invalid Jalali calendar date");
  }
  const target = Date.UTC(gregorian.year, gregorian.month - 1, gregorian.day, partsValue.hour, partsValue.minute);
  const local = new Intl.DateTimeFormat("en-US-u-ca-gregory-nu-latn", { timeZone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" });
  let candidate = target;
  for (let i = 0; i < 4; i++) {
    const value = parts(local, new Date(candidate));
    const represented = Date.UTC(Number(value.year), Number(value.month) - 1, Number(value.day), Number(value.hour), Number(value.minute));
    const delta = target - represented;
    candidate += delta;
    if (!delta) break;
  }
  const check = parts(local, new Date(candidate));
  if (Number(check.year) !== gregorian.year || Number(check.month) !== gregorian.month || Number(check.day) !== gregorian.day || Number(check.hour) !== partsValue.hour || Number(check.minute) !== partsValue.minute) {
    throw new RangeError("The selected local date and time does not exist in this time zone.");
  }
  return new Date(candidate);
}

export function instantToJalaliParts(instant: Date | string, timeZone = "Asia/Tehran"): DateTimeParts {
  const value = parts(new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", { calendar: "persian", numberingSystem: "latn", timeZone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" }), new Date(instant));
  return { year: Number(value.year), month: Number(value.month), day: Number(value.day), hour: Number(value.hour), minute: Number(value.minute) };
}

export function jalaliPartsFromText(value: string): DateTimeParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  return match ? { year: +match[1], month: +match[2], day: +match[3], hour: +match[4], minute: +match[5] } : null;
}
