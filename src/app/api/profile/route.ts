import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { requireUser,AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
const schema=z.object({name:z.string().min(2).max(80).optional(),headline:z.string().max(160).optional(),location:z.string().max(120).optional(),skills:z.array(z.string().min(1).max(40)).max(40).optional(),resumeUrl:z.string().url().nullable().optional()});
export async function PATCH(req:NextRequest){try{const user=await requireUser(),data=schema.parse(await req.json());const updated=await prisma.user.update({where:{id:user.id},data,select:{id:true,name:true,email:true,role:true,headline:true,location:true,skills:true,resumeUrl:true}});return NextResponse.json({user:updated});}catch(error){if(error instanceof AuthError)return NextResponse.json({error:error.message},{status:error.status});if(error instanceof z.ZodError)return NextResponse.json({error:error.issues[0]?.message},{status:400});console.error(error);return NextResponse.json({error:"Unable to update profile."},{status:500});}}
