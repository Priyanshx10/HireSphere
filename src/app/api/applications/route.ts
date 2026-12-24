import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole,AuthError } from "@/lib/auth";
import { notifyUser } from "@/lib/notifications";
import { enforceRateLimit } from "@/lib/rate-limit";
import { guardMutationOrigin } from "@/lib/security";
const schema=z.object({
 jobId:z.string().min(1),
 coverLetter:z.string().max(5000).optional(),
 resumeUrl:z.string().url().refine(v=>["http:","https:"].includes(new URL(v).protocol),"Resume URL must use HTTP or HTTPS.").optional(),
 resumeOriginalName:z.string().max(255).optional(),
 resumeMimeType:z.enum(["application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document"]).optional(),
 resumeSizeBytes:z.number().int().positive().max(5*1024*1024).optional(),
 customCv:z.object({
  headline:z.string().max(160),summary:z.string().max(3000),
  experience:z.string().max(6000),education:z.string().max(3000),skills:z.array(z.string().max(80)).max(40)
 }).strict().optional()
});
export async function GET(){try{const user=await requireRole("CANDIDATE","EMPLOYER","ADMIN");const memberships=user.role==="EMPLOYER"?await prisma.companyMember.findMany({where:{userId:user.id,active:true},select:{companyId:true,role:true}}):[];const managedCompanyIds=memberships.filter(m=>m.role==="OWNER"||m.role==="HIRING_MANAGER").map(m=>m.companyId);const recruiterCompanyIds=memberships.filter(m=>m.role==="RECRUITER").map(m=>m.companyId);const where=user.role==="CANDIDATE"?{candidateId:user.id}:user.role==="ADMIN"?{}:{OR:[...(managedCompanyIds.length?[{job:{companyId:{in:managedCompanyIds}}}]:[]),...(recruiterCompanyIds.length?[{job:{companyId:{in:recruiterCompanyIds}} ,assignedToId:user.id}]:[])]};const applications=await prisma.application.findMany({where,include:{job:{include:{company:{select:{id:true,name:true,logoUrl:true}}}},candidate:{select:{id:true,name:true,email:true,headline:true,skills:true}},assignedTo:{select:{id:true,name:true,email:true}},conversation:{select:{id:true}},events:{orderBy:{createdAt:"asc"}}},orderBy:{updatedAt:"desc"}});return NextResponse.json({applications});}catch(error){if(error instanceof AuthError)return NextResponse.json({error:error.message},{status:error.status});return NextResponse.json({error:"Unable to load applications."},{status:500});}}
export async function POST(req:NextRequest){try{const originError=guardMutationOrigin(req);if(originError)return originError;const user=await requireRole("CANDIDATE");const limited=await enforceRateLimit(req,"apply",user.id,20,60*60*1000);if(limited)return limited;const data=schema.parse(await req.json());const job=await prisma.job.findUnique({where:{id:data.jobId},include:{company:{select:{id:true,ownerId:true,status:true}}}});if(!job||job.status!=="PUBLISHED"||job.company.status!=="VERIFIED")return NextResponse.json({error:"This job is not accepting applications."},{status:404});const created=await prisma.$transaction(async tx=>{const application=await tx.application.create({data:{candidateId:user.id,jobId:job.id,coverLetter:data.coverLetter,resumeUrl:data.resumeUrl,resumeOriginalName:data.resumeOriginalName,resumeMimeType:data.resumeMimeType,resumeSizeBytes:data.resumeSizeBytes,customCv:data.customCv,assignedToId:job.company.ownerId,events:{create:{toStatus:"SUBMITTED",note:"Application submitted."}},conversation:{create:{}}}});return application;});try{await notifyUser({userId:job.company.ownerId,type:"APPLICATION_UPDATE",title:"New job application",body:user.name+" applied for "+job.title+"."});}catch(error){console.error("Application notification failed",error);}return NextResponse.json({application:created},{status:201});}catch(error){if(error instanceof AuthError)return NextResponse.json({error:error.message},{status:error.status});if(error instanceof z.ZodError)return NextResponse.json({error:error.issues[0]?.message},{status:400});if(typeof error==="object"&&error&&"code"in error&&(error as {code:string}).code==="P2002")return NextResponse.json({error:"You have already applied to this job."},{status:409});console.error(error);return NextResponse.json({error:"Unable to submit application."},{status:500});}}
