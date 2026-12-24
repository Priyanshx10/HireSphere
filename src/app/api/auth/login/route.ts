import { NextRequest,NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { guardMutationOrigin } from "@/lib/security";
const schema=z.object({email:z.string().trim().email().max(254),password:z.string().min(1).max(72).refine(value=>Buffer.byteLength(value,"utf8")<=72,"Password must be at most 72 UTF-8 bytes.")});
export async function POST(req:NextRequest){try{const originError=guardMutationOrigin(req);if(originError)return originError;const raw=await req.json(),email=typeof raw?.email==="string"?raw.email.trim().toLowerCase():"unknown";const limited=await enforceRateLimit(req,"login",email,10,15*60*1000);if(limited)return limited;const data=schema.parse({...raw,email}),user=await prisma.user.findUnique({where:{email:data.email.toLowerCase()}});if(!user||!(await bcrypt.compare(data.password,user.passwordHash)))return NextResponse.json({error:"Invalid email or password."},{status:401});if(user.role==="ADMIN"&&user.email.toLowerCase()!=="priyanshyadav1012@gmail.com")return NextResponse.json({error:"Administrator access is restricted to the authorized Google account."},{status:403});await createSession(user.id);return NextResponse.json({user:{id:user.id,name:user.name,email:user.email,role:user.role}});}catch(error){if(error instanceof z.ZodError)return NextResponse.json({error:error.issues[0]?.message},{status:400});console.error(error);return NextResponse.json({error:"Unable to sign in."},{status:500});}}
