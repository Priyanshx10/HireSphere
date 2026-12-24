import { NextRequest,NextResponse } from "next/server";
import { OAuth2Client } from "google-auth-library";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
const ADMIN_EMAIL="priyanshyadav1012@gmail.com";
export async function GET(req:NextRequest){
 const base=process.env.APP_URL||req.nextUrl.origin;
 try{
  const code=req.nextUrl.searchParams.get("code"),state=req.nextUrl.searchParams.get("state"),saved=req.cookies.get("hiresphere_google_state")?.value;
  if(!code||!state||!saved||state!==saved)throw new Error("Google sign-in state validation failed.");
  const id=process.env.GOOGLE_CLIENT_ID,secret=process.env.GOOGLE_CLIENT_SECRET,redirect=process.env.GOOGLE_REDIRECT_URI;
  if(!id||!secret||!redirect)throw new Error("Google OAuth is not configured.");
  const oauth=new OAuth2Client(id,secret,redirect),{tokens}=await oauth.getToken(code);
  if(!tokens.id_token)throw new Error("Google did not return an identity token.");
  const ticket=await oauth.verifyIdToken({idToken:tokens.id_token,audience:id}),payload=ticket.getPayload();
  if(!payload?.email||!payload.email_verified)throw new Error("A verified Google email is required.");
  const email=payload.email.toLowerCase(),isAdmin=email===ADMIN_EMAIL;
  let user=await prisma.user.findUnique({where:{email}});
  if(user?.role==="ADMIN"&&!isAdmin)throw new Error("This administrator account is not authorized.");
  if(!user){
   const randomPassword=randomBytes(48).toString("hex"),passwordHash=await bcrypt.hash(randomPassword,12);
   user=await prisma.user.create({data:{name:payload.name||email.split("@")[0],email,passwordHash,role:isAdmin?"ADMIN":"CANDIDATE",emailVerifiedAt:new Date()}});
  }else{
   user=await prisma.user.update({where:{id:user.id},data:{name:payload.name||user.name,emailVerifiedAt:user.emailVerifiedAt||new Date(),...(isAdmin?{role:"ADMIN" as const}:{})}});
  }
  await createSession(user.id);
  const response=NextResponse.redirect(new URL("/",base));response.cookies.delete("hiresphere_google_state");return response;
 }catch(error){console.error("Google OAuth callback failed",error);const response=NextResponse.redirect(new URL("/login?error=google_signin_failed",base));response.cookies.delete("hiresphere_google_state");return response;}
}
