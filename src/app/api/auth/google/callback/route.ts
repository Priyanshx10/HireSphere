import { NextRequest,NextResponse } from "next/server";
import { createHmac,randomBytes,timingSafeEqual } from "node:crypto";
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
  const tokenResponse=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code,client_id:id,client_secret:secret,redirect_uri:redirect,grant_type:"authorization_code"})});
  if(!tokenResponse.ok)throw new Error("Google token exchange failed.");
  const tokens=await tokenResponse.json() as {id_token?:string};
  if(!tokens.id_token)throw new Error("Google did not return an identity token.");
  const parts=tokens.id_token.split(".");
  if(parts.length!==3)throw new Error("Invalid Google identity token.");
  const header=JSON.parse(Buffer.from(parts[0],"base64url").toString()) as {alg?:string,kid?:string};
  const claims=JSON.parse(Buffer.from(parts[1],"base64url").toString()) as {iss?:string,aud?:string|string[],exp?:number,iat?:number,email?:string,email_verified?:boolean,name?:string};
  if(header.alg!=="RS256"||!header.kid||!claims.aud||(Array.isArray(claims.aud)?!claims.aud.includes(id):claims.aud!==id)||!["accounts.google.com","https://accounts.google.com"].includes(claims.iss||"")||!claims.exp||claims.exp*1000<Date.now()||!claims.iat||claims.iat*1000>Date.now()+60000)throw new Error("Google identity token claims are invalid.");
  const keysResponse=await fetch("https://www.googleapis.com/oauth2/v3/certs");
  if(!keysResponse.ok)throw new Error("Unable to verify Google signing keys.");
  const keys=await keysResponse.json() as {keys:Array<{kid:string,n:string,e:string,kty:string,alg?:string,use?:string}>};
  const jwk=keys.keys.find(key=>key.kid===header.kid&&key.kty==="RSA");
  if(!jwk)throw new Error("Google signing key was not found.");
  const {createPublicKey,verify}=await import("node:crypto");
  const publicKey=createPublicKey({key:{kty:"RSA",n:jwk.n,e:jwk.e},format:"jwk"});
  const valid=verify("RSA-SHA256",Buffer.from(parts[0]+"."+parts[1]),publicKey,Buffer.from(parts[2],"base64url"));
  if(!valid)throw new Error("Google identity token signature is invalid.");
  const payload=claims;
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
