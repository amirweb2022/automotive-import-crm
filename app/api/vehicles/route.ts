import { vehicleService } from "@/lib/vehicles/service";
import { errorResponse } from "@/lib/vehicles/http";
import { vehicleInputSchema, vehicleSearchSchema } from "@/lib/vehicles/validation";
import { getCurrentEmployee } from "@/lib/auth";

export async function GET(request: Request) {
  if (!(await getCurrentEmployee())) return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 });
  try {
    const params = new URL(request.url).searchParams;
    const search = vehicleSearchSchema.parse({ q: params.get("q") ?? "", page: params.get("page") ?? 1, pageSize: params.get("pageSize") ?? 10, from: params.get("from") ?? undefined, to: params.get("to") ?? undefined, vesselName: params.get("vesselName") ?? undefined, partNumber: params.get("partNumber") ?? undefined });
    return Response.json({ data: await vehicleService.search(search.q, search.page, search.pageSize, search.from, search.to, { vesselName: search.vesselName, partNumber: search.partNumber }) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  if (!(await getCurrentEmployee())) return Response.json({ error: { code: "UNAUTHORIZED", message: "برای ادامه، دوباره وارد سامانه شوید." } }, { status: 401 });
  try {
    const input = vehicleInputSchema.parse(await request.json());
    return Response.json({ data: await vehicleService.create(input) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
