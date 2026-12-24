"use client";
import { FormEvent,useEffect,useState } from "react";
import { useParams,useRouter } from "next/navigation";

type Job={id:string;title:string;description:string;skills:string[];company:{name:string}};
type User={name:string;headline:string|null;skills:string[]};
const inputStyle:React.CSSProperties={width:"100%",padding:12,border:"1px solid #dce7df",borderRadius:8,fontSize:13};
const labelStyle:React.CSSProperties={display:"block",fontSize:12,fontWeight:700,marginBottom:7};
export default function ApplyPage(){
 const {jobId}=useParams<{jobId:string}>(),router=useRouter();
 const [job,setJob]=useState<Job|null>(null),[user,setUser]=useState<User|null>(null);
 const [headline,setHeadline]=useState(""),[summary,setSummary]=useState(""),[experience,setExperience]=useState(""),[education,setEducation]=useState(""),[skills,setSkills]=useState("");
 const [coverLetter,setCoverLetter]=useState(""),[file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{let active=true;(async()=>{try{const [me,jobs]=await Promise.all([fetch("/api/auth/me"),fetch("/api/jobs")]);const md=await me.json(),jd=await jobs.json();if(!active)return;if(!md.user||md.user.role!=="CANDIDATE"){router.replace("/login");return;}setUser(md.user);const found=(jd.jobs||[]).find((j:Job)=>j.id===jobId);if(!found){setError("This role is unavailable.");return;}setJob(found);setHeadline(md.user.headline||found.title);setSkills((md.user.skills||found.skills||[]).join(", "));}catch{if(active)setError("Unable to load the application form.");}})();return()=>{active=false;}},[jobId,router]);
 async function submit(e:FormEvent){e.preventDefault();if(!file){setError("Upload a tailored PDF or DOCX resume to continue.");return;}if(file.size>5*1024*1024){setError("Resume must be 5 MB or smaller.");return;}if(!["application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document"].includes(file.type)){setError("Only PDF and DOCX resumes are supported.");return;}setBusy(true);setError("");try{const form=new FormData();form.set("file",file);const uploaded=await fetch("/api/applications/upload",{method:"POST",body:form});const uploadData=await uploaded.json();if(!uploaded.ok)throw new Error(uploadData.error||"Resume upload failed.");const response=await fetch("/api/applications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({jobId,coverLetter,resumeUrl:uploadData.url,resumeOriginalName:file.name,resumeMimeType:file.type,resumeSizeBytes:file.size,customCv:{headline,summary,experience,education,skills:skills.split(",").map(x=>x.trim()).filter(Boolean)}})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Application could not be submitted.");router.replace("/");}catch(err){setError(err instanceof Error?err.message:"Unable to submit application.");}finally{setBusy(false);}}
 if(!job||!user)return <main style={{maxWidth:760,margin:"60px auto",padding:20}}>{error||"Loading application…"}</main>;
 return <main style={{maxWidth:760,margin:"36px auto",padding:20,color:"#20372a"}}><button onClick={()=>router.back()} style={{border:0,background:"transparent",color:"#176b52",cursor:"pointer"}}>← Back</button><h1 style={{fontSize:28,marginBottom:6}}>Apply for {job.title}</h1><p style={{color:"#65766b",fontSize:13}}>{job.company.name} · Customize your CV for this role before submitting.</p><form onSubmit={submit} style={{background:"#fff",border:"1px solid #e3ebe5",borderRadius:14,padding:22,display:"grid",gap:16,marginTop:20}}>
 <div><label style={labelStyle}>CV headline</label><input required maxLength={160} style={inputStyle} value={headline} onChange={e=>setHeadline(e.target.value)}/></div>
 <div><label style={labelStyle}>Professional summary</label><textarea required maxLength={3000} rows={4} style={inputStyle} value={summary} onChange={e=>setSummary(e.target.value)} placeholder="Summarize your relevant experience and impact."/></div>
 <div><label style={labelStyle}>Relevant experience</label><textarea required maxLength={6000} rows={5} style={inputStyle} value={experience} onChange={e=>setExperience(e.target.value)} placeholder="Tailor your experience to the job requirements."/></div>
 <div><label style={labelStyle}>Education</label><textarea required maxLength={3000} rows={3} style={inputStyle} value={education} onChange={e=>setEducation(e.target.value)}/></div>
 <div><label style={labelStyle}>Relevant skills (comma-separated)</label><input style={inputStyle} value={skills} onChange={e=>setSkills(e.target.value)}/></div>
 <div><label style={labelStyle}>Resume file (PDF or DOCX, max 5 MB)</label><input required type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>setFile(e.target.files?.[0]||null)}/></div>
 <div><label style={labelStyle}>Cover letter</label><textarea maxLength={5000} rows={5} style={inputStyle} value={coverLetter} onChange={e=>setCoverLetter(e.target.value)} placeholder="Explain why you're a strong fit for this role."/></div>
 {error&&<p role="alert" style={{color:"#b42318",fontSize:12}}>{error}</p>}
 <button disabled={busy} style={{background:"#176b52",color:"#fff",border:0,borderRadius:9,padding:13,fontWeight:700,cursor:"pointer"}}>{busy?"Submitting…":"Submit application"}</button>
 </form></main>;
}
