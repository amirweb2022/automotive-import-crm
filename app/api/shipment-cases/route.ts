import { transportService } from "@/lib/transport/service";
import { authorized, transportErrorResponse } from "@/lib/transport/http";
import { caseSchema, pageSchema } from "@/lib/transport/validation";
import { dateOnlyJsonResponse } from "@/lib/date-only-response";
export async function GET(request: Request) { const a=await authorized(request); if(a.response)return a.response; try { const p=new URL(request.url).searchParams; const x=pageSchema.parse({q:p.get("q")??"",page:p.get("page")??1,pageSize:p.get("pageSize")??10,vesselName:p.get("vesselName")??undefined,partNumber:p.get("partNumber")??undefined}); return dateOnlyJsonResponse(await transportService.listCases(x.q,x.page,x.pageSize,{vesselName:x.vesselName,partNumber:x.partNumber})); } catch(e){return transportErrorResponse(e);} }
export async function POST(request: Request) { const a=await authorized(request); if(a.response)return a.response; try { return dateOnlyJsonResponse(await transportService.createCase(caseSchema.parse(await request.json()),a.employee!.id),{status:201}); } catch(e){return transportErrorResponse(e);} }

