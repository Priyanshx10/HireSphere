import { NextRequest,NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { requireRole,AuthError } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { guardMutationOrigin } from "@/lib/security";
export const runtime="nodejs";
export async function POST(req:NextRequest){
 try{
  const originError=guardMutationOrigin(req);if(originError)return originError;
  const user=await requireRole("CANDIDATE");
  const limited=await enforceRateLimit(req,"resume-upload",user.id,10,60*60*1000);if(limited)return limited;
  const form=await req.formData(),file=form.get("file");
  if(!(file instanceof File))return NextResponse.json({error:"Resume file is required."},{status:400});
  const allowed=["application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
  if(!allowed.includes(file.type)||file.size===0||file.size>5*1024*1024)return NextResponse.json({error:"Upload a PDF or DOCX file up to 5 MB."},{status:400});
  const ext=file.type==="application/pdf"?"pdf":"docx";
  const blob=await put(`candidate-resumes/${user.id}/${crypto.randomUUID()}.${ext}`,file,{access:"private",addRandomSuffix:false});
  return NextResponse.json({url:blob.url});
 }catch(error){if(error instanceof AuthError)return NextResponse.json({error:error.message},{status:error.status});console.error("Resume upload failed",error);return NextResponse.json({error:"Unable to upload resume."},{status:500});}
}
