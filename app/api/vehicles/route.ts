import { vehicleService } from "@/lib/vehicles/service";
import { errorResponse } from "@/lib/vehicles/http";
import { vehicleInputSchema, vehicleSearchSchema } from "@/lib/vehicles/validation";

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const search = vehicleSearchSchema.parse({ q: params.get("q") ?? "", page: params.get("page") ?? 1, pageSize: params.get("pageSize") ?? 10 });
    return Response.json({ data: await vehicleService.search(search.q, search.page, search.pageSize) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = vehicleInputSchema.parse(await request.json());
    return Response.json({ data: await vehicleService.create(input) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
