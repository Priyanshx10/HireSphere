import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { requireRole,AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { scoreJobMatch } from "@/lib/ai";
import { enforceRateLimit } from "@/lib/rate-limit";
import { guardMutationOrigin } from "@/lib/security";
const schema=z.object({jobId:z.string()});
export async function POST(req:NextRequest){try{const originError=guardMutationOrigin(req);if(originError)return originError;const user=await requireRole("CANDIDATE");const limited=await enforceRateLimit(req,"ai-match",user.id,30,60*60*1000);if(limited)return limited;const {jobId}=schema.parse(await req.json());const [candidate,job]=await Promise.all([prisma.user.findUnique({where:{id:user.id}}),prisma.job.findFirst({where:{id:jobId,status:"PUBLISHED",company:{status:"VERIFIED"}}})]);if(!candidate||!job)return NextResponse.json({error:"Candidate or job not found."},{status:404});const match=await scoreJobMatch({candidateSkills:candidate.skills,candidateHeadline:candidate.headline,jobTitle:job.title,jobDescription:job.description,requiredSkills:job.skills});return NextResponse.json({match});}catch(error){if(error instanceof AuthError)return NextResponse.json({error:error.message},{status:error.status});if(error instanceof z.ZodError)return NextResponse.json({error:error.issues[0]?.message},{status:400});console.error(error);return NextResponse.json({error:"Unable to calculate match."},{status:500});}}
