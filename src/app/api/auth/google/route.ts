import { NextRequest,NextResponse } from "next/server";
import { OAuth2Client } from "google-auth-library";
import { randomBytes } from "node:crypto";
function client(){const id=process.env.GOOGLE_CLIENT_ID,secret=process.env.GOOGLE_CLIENT_SECRET,redirect=process.env.GOOGLE_REDIRECT_URI;if(!id||!secret||!redirect)throw new Error("Google OAuth is not configured.");return new OAuth2Client(id,secret,redirect);}
export async function GET(req:NextRequest){
 try{const state=randomBytes(32).toString("hex"),oauth=client(),url=oauth.generateAuthUrl({access_type:"online",scope:["openid","email","profile"],state,prompt:"select_account"});const response=NextResponse.redirect(url);response.cookies.set("hiresphere_google_state",state,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:600});return response;}
 catch(error){console.error("Google OAuth start failed",error);return NextResponse.redirect(new URL("/login?error=google_unavailable",req.url));}
}
