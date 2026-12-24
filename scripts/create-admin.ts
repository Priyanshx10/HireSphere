import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL must be configured.");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 1 }) });
async function main(){
 const email=process.env.ADMIN_EMAIL?.toLowerCase(),password=process.env.ADMIN_PASSWORD,name=process.env.ADMIN_NAME||"HireSphere Admin";
 if(!email||!password||password.length<14 || Buffer.byteLength(password,"utf8")>72)throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (14+ characters, maximum 72 UTF-8 bytes).");
 const passwordHash=await bcrypt.hash(password,12);
 const user=await prisma.user.upsert({where:{email},create:{name,email,passwordHash,role:"ADMIN"},update:{name,passwordHash,role:"ADMIN"}});
 console.log("Admin account provisioned:",user.email);
}
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>prisma.$disconnect());
