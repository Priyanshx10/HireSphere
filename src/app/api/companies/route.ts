import { NextResponse } from "next/server";
import { requireRole,AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
export async function GET(){try{const user=await requireRole("EMPLOYER","ADMIN");const companies=await prisma.company.findMany({where:user.role==="ADMIN"?{}:{members:{some:{userId:user.id,active:true}}},include:{owner:{select:{name:true,email:true}},members:{where:{active:true},include:{user:{select:{id:true,name:true,email:true}}}},_count:{select:{jobs:true}}},orderBy:{createdAt:"desc"}});return NextResponse.json({companies});}catch(error){if(error instanceof AuthError)return NextResponse.json({error:error.message},{status:error.status});return NextResponse.json({error:"Unable to load companies."},{status:500});}}
