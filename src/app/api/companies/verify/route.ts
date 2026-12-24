import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { requireRole,AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { notifyUser } from "@/lib/notifications";
import { guardMutationOrigin } from "@/lib/security";
const schema=z.object({companyId:z.string(),decision:z.enum(["VERIFIED","REJECTED"]),note:z.string().max(500).optional()});
export async function POST(req:NextRequest){try{const originError=guardMutationOrigin(req);if(originError)return originError;await requireRole("ADMIN");const data=schema.parse(await req.json());const company=await prisma.company.update({where:{id:data.companyId},data:{status:data.decision,verificationNote:data.note}});try{await notifyUser({userId:company.ownerId,type:"COMPANY_VERIFICATION",title:data.decision==="VERIFIED"?"Company verified":"Company verification update",body:data.decision==="VERIFIED"?"Your company can now publish jobs.":data.note||"Your company verification was not approved."});}catch(error){console.error("Company verification notification failed",error);}return NextResponse.json({company});}catch(error){if(error instanceof AuthError)return NextResponse.json({error:error.message},{status:error.status});if(error instanceof z.ZodError)return NextResponse.json({error:error.issues[0]?.message},{status:400});console.error(error);return NextResponse.json({error:"Unable to update company verification."},{status:500});}}
