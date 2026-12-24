import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { MessageThread } from "@/components/message-thread";
export default async function ConversationPage({params}:{params:Promise<{conversationId:string}>}){
 const user=await getCurrentUser();if(!user)redirect("/login");
 const {conversationId}=await params;
 return <main style={{minHeight:"100vh",background:"#f7f9f7",padding:"36px 18px"}}>
  <div style={{maxWidth:760,margin:"0 auto"}}>
   <Link href="/" style={{color:"#176b52",fontSize:12,fontWeight:800,textDecoration:"none"}}>← Back to HireSphere</Link>
   <h1 style={{fontSize:28,letterSpacing:-1,margin:"18px 0 5px"}}>Application conversation</h1>
   <p style={{fontSize:12,color:"#78827d",marginBottom:20}}>Messages are attached to an application and visible only to the candidate and authorized company members.</p>
   <MessageThread conversationId={conversationId} currentUserId={user.id}/>
  </div>
 </main>;
}
