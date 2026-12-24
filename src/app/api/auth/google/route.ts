import { NextRequest,NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
export async function GET(req:NextRequest){
 try{const clientId=process.env.GOOGLE_CLIENT_ID,redirect=process.env.GOOGLE_REDIRECT_URI;if(!clientId||!redirect)throw new Error("Google OAuth is not configured.");const state=randomBytes(32).toString("hex"),url=new URL("https://accounts.google.com/o/oauth2/v2/auth");url.searchParams.set("client_id",clientId);url.searchParams.set("redirect_uri",redirect);url.searchParams.set("response_type","code");url.searchParams.set("scope","openid email profile");url.searchParams.set("state",state);url.searchParams.set("prompt","select_account");const response=NextResponse.redirect(url);response.cookies.set("hiresphere_google_state",state,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:600});return response;}
 catch(error){console.error("Google OAuth start failed",error);return NextResponse.redirect(new URL("/login?error=google_unavailable",req.url));}
}
