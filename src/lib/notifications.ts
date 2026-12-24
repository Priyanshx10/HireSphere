import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import type { NotificationType } from "@/generated/prisma/client";
export async function notifyUser(input:{userId:string;type:NotificationType;title:string;body:string;email?:string}){
 const notification=await prisma.notification.create({data:{userId:input.userId,type:input.type,title:input.title,body:input.body}});
 if(input.email&&process.env.RESEND_API_KEY&&process.env.EMAIL_FROM){try{const resend=new Resend(process.env.RESEND_API_KEY);await resend.emails.send({from:process.env.EMAIL_FROM,to:input.email,subject:input.title,text:input.body});}catch(error){console.error("Resend delivery failed",error);}}
 return notification;
}
