import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { requireUser,AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";
import { guardMutationOrigin } from "@/lib/security";
const schema=z.object({name:z.string().min(2).max(80).optional(),headline:z.string().max(160).optional(),location:z.string().max(120).optional(),skills:z.array(z.string().min(1).max(40)).max(40).optional(),resumeUrl:z.string().url().refine(v=>["http:","https:"].includes(new URL(v).protocol),"Resume URL must use HTTP or HTTPS.").nullable().optional()});
export async function PATCH(req:NextRequest){try{const originError=guardMutationOrigin(req);if(originError)return originError;const user=await requireUser();const limited=await enforceRateLimit(req,"profile",user.id,30,60*60*1000);if(limited)return limited;const data=schema.parse(await req.json());const updated=await prisma.user.update({where:{id:user.id},data,select:{id:true,name:true,email:true,role:true,headline:true,location:true,skills:true,resumeUrl:true}});return NextResponse.json({user:updated});}catch(error){if(error instanceof AuthError)return NextResponse.json({error:error.message},{status:error.status});if(error instanceof z.ZodError)return NextResponse.json({error:error.issues[0]?.message},{status:400});console.error(error);return NextResponse.json({error:"Unable to update profile."},{status:500});}}
