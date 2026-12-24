import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { slugify } from "@/lib/http";
import { enforceRateLimit } from "@/lib/rate-limit";
import { guardMutationOrigin } from "@/lib/security";
const bodySchema=z.object({name:z.string().min(2).max(80),email:z.string().email(),password:z.string().min(10).max(72).refine(value=>Buffer.byteLength(value,"utf8")<=72,"Password must be at most 72 UTF-8 bytes."),role:z.enum(["CANDIDATE","EMPLOYER"]).default("CANDIDATE"),companyName:z.string().min(2).max(120).optional(),website:z.string().url().refine(v=>["http:","https:"].includes(new URL(v).protocol),"Website must use HTTP or HTTPS.").optional(),location:z.string().max(120).optional()});
export async function POST(req:NextRequest){
 try{
  const originError=guardMutationOrigin(req);if(originError)return originError;
  const raw=await req.json(),email=typeof raw?.email==="string"?raw.email.trim().toLowerCase():"unknown";
  const limited=await enforceRateLimit(req,"register",email,5,60*60*1000);if(limited)return limited;
  const data=bodySchema.parse({...raw,email});
  if(data.role==="EMPLOYER"&&!data.companyName)return NextResponse.json({error:"Company name is required for employer registration."},{status:400});
  const exists=await prisma.user.findUnique({where:{email}});if(exists)return NextResponse.json({error:"An account with this email already exists."},{status:409});
  const passwordHash=await bcrypt.hash(data.password,12);
  const user=await prisma.$transaction(async tx=>{
   const created=await tx.user.create({data:{name:data.name,email,passwordHash,role:data.role,location:data.location}});
   if(data.role==="EMPLOYER"&&data.companyName){
    const base=slugify(data.companyName)||"company",slug=base+"-"+created.id.slice(-6);
    await tx.company.create({data:{name:data.companyName,slug,website:data.website,domain:data.website?new URL(data.website).hostname.replace(/^www\./,""):null,ownerId:created.id,members:{create:{userId:created.id,role:"OWNER"}}}});
   }
   return created;
  });
  await createSession(user.id);
  return NextResponse.json({user:{id:user.id,name:user.name,email:user.email,role:user.role},message:data.role==="EMPLOYER"?"Account created. Company verification is required before posting jobs.":"Account created successfully."},{status:201});
 }catch(error){if(error instanceof z.ZodError)return NextResponse.json({error:error.issues[0]?.message||"Invalid input."},{status:400});if(typeof error==="object"&&error&&"code"in error&&(error as {code:string}).code==="P2002")return NextResponse.json({error:"An account with this email already exists."},{status:409});console.error(error);return NextResponse.json({error:"Unable to create account."},{status:500});}
}
