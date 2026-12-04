import { getCurrentEmployee } from "@/lib/auth";
export async function GET() {
 const actor=await getCurrentEmployee(); if(!actor)return Response.json({error:{code:"UNAUTHORIZED"}},{status:401});
 return Response.json({error:{code:"SMS_DISABLED",message:"مدیریت پیامک غیرفعال است."}},{status:410});
}
export async function POST() {
 const actor=await getCurrentEmployee(); if(!actor)return Response.json({error:{code:"UNAUTHORIZED"}},{status:401});
 return Response.json({error:{code:"SMS_DISABLED",message:"SMS functionality is disabled."}},{status:410});
}
