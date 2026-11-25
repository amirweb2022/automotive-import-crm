import { transportService } from "@/lib/transport/service"; import { authorized, transportErrorResponse } from "@/lib/transport/http";
import { dateOnlyJsonResponse } from "@/lib/date-only-response";
export async function GET(request:Request,context:{ params: Promise<{ id: string }> }){const a=await authorized(request);if(a.response)return a.response;try{const {id}=await context.params;const d=await transportService.getCase(id);return d?dateOnlyJsonResponse(d):Response.json({error:{code:"NOT_FOUND",message:"پرونده پیدا نشد."}},{status:404});}catch(e){return transportErrorResponse(e);}}
