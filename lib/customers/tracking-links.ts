import { query as dbQuery } from "@/lib/db";
import { normalizePhone } from "./validation";
import { normalizeSearchDigits } from "@/lib/vehicles/search";

export const trackingLinksService = {
  async search(query: string, page: number, pageSize: number) {
    const q = query.trim();
    const digits = normalizeSearchDigits(q).replace(/\D/g, "");
    const phone = digits ? normalizePhone(digits) : "";
    const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    const offset = (page - 1) * pageSize;
    const params = q ? [pattern, `%${digits}%`, `%${phone}%`, pageSize, offset] : [pageSize, offset];
    const filter = q ? `AND (c.display_name ILIKE $1 ESCAPE E'\\\\' OR c.phone LIKE $2 ESCAPE E'\\\\' OR c.phone LIKE $3 ESCAPE E'\\\\')` : "";
    const limitParam = q ? "$4" : "$1";
    const offsetParam = q ? "$5" : "$2";
    const result = await dbQuery<{ id: string; displayName: string; trackingToken: string; total: string }>(
      `SELECT c.id, c.display_name AS "displayName", c.tracking_token AS "trackingToken",
       count(*) OVER()::text AS total
       FROM customers c
       WHERE EXISTS (SELECT 1 FROM vehicle_customer_relationships r
         JOIN shipment_cases s ON s.vehicle_id = r.vehicle_id AND s.lifecycle = 'OPEN'
         WHERE r.customer_id = c.id AND r.ended_at IS NULL)
       ${filter}
       ORDER BY c.created_at DESC, c.id ASC LIMIT ${limitParam} OFFSET ${offsetParam}`,
      params);
    const countResult = result.rows.length ? Number(result.rows[0].total) : await countMatches(q, pattern, digits, phone);
    const items = result.rows.map((row) => ({ id: row.id, displayName: row.displayName, trackingToken: row.trackingToken }));

    return { items, total: countResult, page, pageSize, totalPages: Math.ceil(countResult / pageSize) };
  },
};

async function countMatches(q: string, pattern: string, digits: string, phone: string) {
  const params = q ? [pattern, `%${digits}%`, `%${phone}%`] : [];
  const filter = q ? `AND (c.display_name ILIKE $1 ESCAPE E'\\\\' OR c.phone LIKE $2 ESCAPE E'\\\\' OR c.phone LIKE $3 ESCAPE E'\\\\')` : "";
  const result = await dbQuery<{ total: string }>(
    `SELECT count(*)::text AS total FROM customers c
     WHERE EXISTS (SELECT 1 FROM vehicle_customer_relationships r
       JOIN shipment_cases s ON s.vehicle_id = r.vehicle_id AND s.lifecycle = 'OPEN'
       WHERE r.customer_id = c.id AND r.ended_at IS NULL) ${filter}`, params);
  return Number(result.rows[0]?.total ?? 0);
}
