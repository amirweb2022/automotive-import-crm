import { NextResponse } from "next/server";
import { getCurrentEmployee } from "@/lib/auth";
export async function GET() { const employee = await getCurrentEmployee(); return employee ? NextResponse.json({ data: employee }) : NextResponse.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 }); }
