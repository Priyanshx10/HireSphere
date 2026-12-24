import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { requireUser,AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publishMessage } from "@/lib/realtime";
import { notifyUser } from "@/lib/notifications";
import { enforceRateLimit } from "@/lib/rate-limit";
import { guardMutationOrigin } from "@/lib/security";
async function canAccessConversation(conversationId:string,userId:string,role:string){
 const conversation=await prisma.conversation.findUnique({where:{id:conversationId},include:{application:{include:{job:{include:{company:{include:{members:true}}}}}}}});
 if(!conversation)return null;
 const app=conversation.application;
 const allowed=app.candidateId===userId||role==="ADMIN"||app.job.company.members.some(m=>m.userId===userId&&m.active);
 return allowed?conversation:null;
}
export async function GET(req:NextRequest){try{const user=await requireUser(),conversationId=req.nextUrl.searchParams.get("conversationId");if(!conversationId)return NextResponse.json({error:"conversationId is required."},{status:400});const conversation=await canAccessConversation(conversationId,user.id,user.role);if(!conversation)return NextResponse.json({error:"Conversation not found."},{status:404});const messages=await prisma.message.findMany({where:{conversationId},include:{sender:{select:{id:true,name:true,role:true}}},orderBy:{createdAt:"asc"},take:100});return NextResponse.json({messages});}catch(error){if(error instanceof AuthError)return NextResponse.json({error:error.message},{status:error.status});return NextResponse.json({error:"Unable to load messages."},{status:500});}}
const schema=z.object({conversationId:z.string(),body:z.string().trim().min(1).max(4000)});
export async function POST(req:NextRequest){try{const originError=guardMutationOrigin(req);if(originError)return originError;const user=await requireUser();const limited=await enforceRateLimit(req,"message",user.id,60,60*1000);if(limited)return limited;const data=schema.parse(await req.json()),conversation=await canAccessConversation(data.conversationId,user.id,user.role);if(!conversation)return NextResponse.json({error:"Conversation not found."},{status:404});const message=await prisma.message.create({data:{conversationId:data.conversationId,senderId:user.id,body:data.body},include:{sender:{select:{id:true,name:true,role:true}}}});try{await publishMessage(data.conversationId,message);}catch(error){console.error("Realtime publish failed; message remains persisted",error);}const app=await prisma.application.findUnique({where:{id:conversation.applicationId},include:{candidate:{select:{email:true}},assignedTo:{select:{id:true,email:true}},job:{select:{title:true,company:{select:{ownerId:true}}}}}});if(app){const recipientId=app.candidateId===user.id?(app.assignedToId||app.job.company.ownerId):app.candidateId;const recipientEmail=app.candidateId===user.id?app.assignedTo?.email:app.candidate.email;try{await notifyUser({userId:recipientId,type:"NEW_MESSAGE",title:"New HireSphere message",body:user.name+" sent you a message about "+app.job.title+".",email:recipientEmail});}catch(error){console.error("Message notification failed",error);}}return NextResponse.json({message},{status:201});}catch(error){if(error instanceof AuthError)return NextResponse.json({error:error.message},{status:error.status});if(error instanceof z.ZodError)return NextResponse.json({error:error.issues[0]?.message},{status:400});console.error(error);return NextResponse.json({error:"Unable to send message."},{status:500});}}
