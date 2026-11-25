import type { Prisma } from "@/generated/prisma/client";

export async function nextTransportIdentifier(
  tx: Prisma.TransactionClient,
  kind: "voyage" | "carrier",
  date = new Date(),
) {
  const year = date.getUTCFullYear();
  const scope = kind === "voyage" ? `voyage-${year}` : "carrier";
  const rows = await tx.$queryRaw<{ value: bigint }[]>`
    INSERT INTO "identifier_counters" ("scope", "value")
    VALUES (${scope}, 1)
    ON CONFLICT ("scope") DO UPDATE
      SET "value" = "identifier_counters"."value" + 1
    RETURNING "value"
  `;
  const sequence = String(rows[0].value).padStart(6, "0");
  return kind === "voyage" ? `VOY-${year}-${sequence}` : `CAR-${sequence}`;
}
