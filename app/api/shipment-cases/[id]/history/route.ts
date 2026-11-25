import { transportService } from "@/lib/transport/service"; import { authorized, transportErrorResponse } from "@/lib/transport/http";
import { dateOnlyResponseValue } from "@/lib/date-only-response";
export async function GET(request:Request,context:{ params: Promise<{ id: string }> }){const a=await authorized(request);if(a.response)return a.response;try{const {id}=await context.params;return Response.json({data:dateOnlyResponseValue(await transportService.statusHistory(id))});}catch(e){return transportErrorResponse(e);}}
