import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import type { UserRole } from "@prisma/client";
const COOKIE = "hiresphere_session";
function key() { const secret=process.env.AUTH_SECRET; if(!secret || secret.length<32) throw new Error("AUTH_SECRET must contain at least 32 characters."); return new TextEncoder().encode(secret); }
export async function createSession(userId:string) {
 const token=await new SignJWT({sub:userId}).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("7d").sign(key());
 (await cookies()).set(COOKIE,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:604800});
}
export async function clearSession(){(await cookies()).delete(COOKIE);}
export async function getCurrentUser(){
 const token=(await cookies()).get(COOKIE)?.value;if(!token)return null;
 try{const {payload}=await jwtVerify(token,key());if(!payload.sub)return null;return await prisma.user.findUnique({where:{id:String(payload.sub)},select:{id:true,name:true,email:true,role:true,headline:true,location:true,skills:true,emailVerifiedAt:true}});}catch{return null;}
}
export class AuthError extends Error{constructor(message:string,public status:number){super(message);}}
export async function requireUser(){const user=await getCurrentUser();if(!user)throw new AuthError("Authentication required.",401);return user;}
export async function requireRole(...roles:UserRole[]){const user=await requireUser();if(!roles.includes(user.role))throw new AuthError("Insufficient permissions.",403);return user;}
