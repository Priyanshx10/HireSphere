import { NextRequest,NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
const schema=z.object({email:z.string().email(),password:z.string().min(1)});
export async function POST(req:NextRequest){try{const data=schema.parse(await req.json()),user=await prisma.user.findUnique({where:{email:data.email.toLowerCase()}});if(!user||!(await bcrypt.compare(data.password,user.passwordHash)))return NextResponse.json({error:"Invalid email or password."},{status:401});await createSession(user.id);return NextResponse.json({user:{id:user.id,name:user.name,email:user.email,role:user.role}});}catch(error){if(error instanceof z.ZodError)return NextResponse.json({error:error.issues[0]?.message},{status:400});console.error(error);return NextResponse.json({error:"Unable to sign in."},{status:500});}}
