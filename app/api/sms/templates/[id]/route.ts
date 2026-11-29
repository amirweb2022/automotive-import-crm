import { getCurrentEmployee } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { templateInputSchema } from "@/lib/sms/validation";
export async function PATCH(request: Request, { params }: RouteContext<"/api/sms/templates/[id]">) { const actor = await getCurrentEmployee(); if (!actor) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401 }); if (actor.role !== "ADMIN") return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 }); try { const { id } = await params; const body = await request.json() as Record<string, unknown>; const prior = await prisma.smsTemplate.findUnique({ where: { id } }); if (!prior) return Response.json({ error: { code: "NOT_FOUND" } }, { status: 404 });
  if (body.action === "activate") {
    const validated = templateInputSchema.safeParse({ eventType: prior.eventType, name: prior.name, body: prior.body, isActive: false });
    if (!validated.success) return Response.json({ error: { code: "INVALID_TEMPLATE", message: "اطلاعات قالب پیامک معتبر نیست. موارد واردشده را بررسی کنید." } }, { status: 400 });
    const active = await prisma.$transaction(async tx => { await tx.$queryRaw`SELECT "id" FROM "sms_templates" WHERE "event_type" = ${prior.eventType} FOR UPDATE`; await tx.smsTemplate.updateMany({ where: { eventType: prior.eventType, isActive: true }, data: { isActive: false } }); return tx.smsTemplate.update({ where: { id }, data: { isActive: true } }); });
    return Response.json({ data: active });
  }
  if (body.action === "deactivate") return Response.json({ data: await prisma.smsTemplate.update({ where: { id }, data: { isActive: false } }) });
  const input = templateInputSchema.parse({ ...body, isActive: false });
  const currentMax = await prisma.smsTemplate.aggregate({ where: { eventType: input.eventType }, _max: { version: true } });
  return Response.json({ data: await prisma.smsTemplate.create({ data: { ...input, isActive: false, version: (currentMax._max.version ?? 0) + 1 } }) });
 } catch (error) { console.error("SMS template update failed", error); return Response.json({ error: { code: "VALIDATION_ERROR", message: "ذخیره قالب پیامک انجام نشد. اطلاعات را بررسی و دوباره تلاش کنید." } }, { status: 400 }); } }
