export function customerTrackingUrl(token: string, origin?: string) {
  const path = `/track/${encodeURIComponent(token)}`;
  return origin ? new URL(path, origin).toString() : path;
}
