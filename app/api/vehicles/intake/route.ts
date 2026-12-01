import { getCurrentEmployee } from "@/lib/auth";
import { CustomerError } from "@/lib/customers/service";
import { customerErrorResponse, unauthorized } from "@/lib/customers/http";
import { errorResponse } from "@/lib/vehicles/http";
import { vehicleService } from "@/lib/vehicles/service";
import { vehicleIntakeSchema } from "@/lib/vehicles/validation";

export async function POST(request: Request) {
  const actor = await getCurrentEmployee();
  if (!actor) return unauthorized();
  try {
    const input = vehicleIntakeSchema.parse(await request.json());
    return Response.json({ data: await vehicleService.createIntake(input, actor.id) }, { status: 201 });
  } catch (error) {
    if (error instanceof CustomerError) return customerErrorResponse(error);
    return errorResponse(error);
  }
}
