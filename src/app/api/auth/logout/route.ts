import { NextRequest,NextResponse } from "next/server";
import { clearSession } from "@/lib/auth";
import { guardMutationOrigin } from "@/lib/security";
export async function POST(req:NextRequest){const originError=guardMutationOrigin(req);if(originError)return originError;await clearSession();return NextResponse.json({ok:true});}
