const SCALE=BigInt(10_000);
export function decimal4(value:string|number|bigint):bigint {
  const text=String(value).trim();
  const match=/^(-?)(\d+)(?:\.(\d{1,4}))?$/.exec(text);
  if(!match)throw new RangeError("Expected a decimal with at most four fractional places");
  const fraction=(match[3]??"").padEnd(4,"0");
  const scaled=BigInt(match[2])*SCALE+BigInt(fraction||"0");
  return match[1]? -scaled:scaled;
}
export function decimal4Text(value:bigint):string {
  const zero=BigInt(0);const sign=value<zero?"-":"";const abs=value<zero?-value:value;
  return `${sign}${abs/SCALE}.${String(abs%SCALE).padStart(4,"0")}`;
}
