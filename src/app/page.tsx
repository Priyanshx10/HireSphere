"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BriefcaseBusiness, ClipboardList, LogOut, Search, Target } from "lucide-react";

type User = { id:string; name:string; email:string; role:"CANDIDATE"|"EMPLOYER"|"ADMIN" };
type Job = { id:string; title:string; location:string|null; employmentType:string; salaryMin:number|null; salaryMax:number|null; currency:string; skills:string[]; createdAt:string; company:{name:string} };
type Application = { id:string; status:string; createdAt:string; job:{title:string;company:{name:string}} };

export default function App() {
  const router = useRouter();
  const [user,setUser] = useState<User|null>(null);
  const [jobs,setJobs] = useState<Job[]>([]);
  const [applications,setApplications] = useState<Application[]>([]);
  const [query,setQuery] = useState("");
  const [view,setView] = useState<"jobs"|"applications">("jobs");
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [meResponse,jobsResponse] = await Promise.all([fetch("/api/auth/me"),fetch("/api/jobs")]);
        const me = await meResponse.json();
        const jobData = await jobsResponse.json();
        if (!active) return;
        if (!meResponse.ok || !me.user) { router.replace("/login"); return; }
        setUser(me.user);
        setJobs(Array.isArray(jobData.jobs) ? jobData.jobs : []);
        if (me.user.role === "CANDIDATE" || me.user.role === "EMPLOYER" || me.user.role === "ADMIN") {
          const appsResponse = await fetch("/api/applications");
          const appsData = await appsResponse.json();
          if (active && appsResponse.ok) setApplications(Array.isArray(appsData.applications) ? appsData.applications : []);
        }
      } catch {
        if (active) setError("We couldn't load your workspace. Please refresh and try again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  },[router]);

  const filteredJobs = useMemo(() => jobs.filter(job =>
    [job.title,job.company.name,job.location ?? "",...job.skills].join(" ").toLowerCase().includes(query.toLowerCase())
  ),[jobs,query]);

  async function signOut() {
    await fetch("/api/auth/logout",{method:"POST"});
    router.replace("/login");
  }

  if (loading) return <main style={shell}><p>Loading your workspace…</p></main>;
  if (!user) return <main style={shell}><p>{error || "Redirecting to sign in…"}</p></main>;

  return <main style={shell}>
    <header style={header}>
      <div style={{display:"flex",alignItems:"center",gap:10,fontWeight:800,fontSize:20,color:"#164b38"}}><Target/> HireSphere</div>
      <div style={{display:"flex",alignItems:"center",gap:14}}>
        <span style={{fontSize:12,color:"#53645b"}}>{user.name} · {user.role.toLowerCase()}</span>
        <button style={secondaryButton} onClick={signOut}><LogOut size={14}/> Sign out</button>
      </div>
    </header>
    <section style={{maxWidth:1100,margin:"34px auto",padding:"0 22px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:16,flexWrap:"wrap"}}>
        <div><p style={eyebrow}>YOUR WORKSPACE</p><h1 style={{fontSize:30,margin:"8px 0"}}>Welcome, {user.name}</h1><p style={{color:"#66756c",margin:0}}>Your workspace is showing live records from HireSphere.</p></div>
        <div style={{display:"flex",gap:8}}>
          <button style={view==="jobs"?primaryButton:secondaryButton} onClick={()=>setView("jobs")}><BriefcaseBusiness size={14}/> Published jobs</button>
          <button style={view==="applications"?primaryButton:secondaryButton} onClick={()=>setView("applications")}><ClipboardList size={14}/> Applications</button>
        </div>
      </div>
      {error && <p role="alert" style={{color:"#b42318",marginTop:18}}>{error}</p>}
      {view==="jobs" ? <>
        <div style={{...searchBox,marginTop:26}}><Search size={16}/><input aria-label="Search jobs" placeholder="Search published jobs, companies or skills…" value={query} onChange={e=>setQuery(e.target.value)} style={searchInput}/></div>
        {filteredJobs.length===0 ? <Empty title="No published jobs found" detail={query ? "Try a different search term." : "Published and verified company roles will appear here when available."}/> :
          <div style={grid}>{filteredJobs.map(job=><article key={job.id} style={jobCard}>
            <p style={{fontSize:12,color:"#64756b",margin:"0 0 8px"}}>{job.company.name}</p>
            <h2 style={{fontSize:18,margin:"0 0 9px"}}>{job.title}</h2>
            <p style={{fontSize:12,color:"#64756b",margin:"0 0 12px"}}>{job.location || "Location not specified"} · {job.employmentType.replaceAll("_"," ").toLowerCase()}</p>
            <p style={{fontSize:12,color:"#64756b",margin:"0 0 12px"}}>{job.salaryMin || job.salaryMax ? `${job.currency} ${job.salaryMin ?? "—"}–${job.salaryMax ?? "—"}` : "Compensation not listed"}</p>
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:18}}>{job.skills.map(skill=><span key={skill} style={tag}>{skill}</span>)}</div>
            {user.role==="CANDIDATE" ? <button style={primaryButton} onClick={()=>router.push(`/jobs/${job.id}/apply`)}>Customize CV & apply <ArrowRight size={14}/></button> : <span style={{fontSize:12,color:"#64756b"}}>Candidate application flow</span>}
          </article>)}</div>}
      </> : applications.length===0 ? <Empty title="No applications yet" detail="Applications submitted through job-specific forms will appear here."/> :
        <div style={{...jobCard,marginTop:24,overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}><thead><tr><th style={cell}>Role</th><th style={cell}>Company</th><th style={cell}>Status</th><th style={cell}>Submitted</th></tr></thead><tbody>{applications.map(app=><tr key={app.id}><td style={cell}>{app.job.title}</td><td style={cell}>{app.job.company.name}</td><td style={cell}>{app.status.replaceAll("_"," ")}</td><td style={cell}>{new Date(app.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table></div>}
    </section>
  </main>;
}

function Empty({title,detail}:{title:string;detail:string}) {
  return <section style={{...jobCard,marginTop:24,textAlign:"center",padding:42}}><h2 style={{fontSize:18,margin:"0 0 8px"}}>{title}</h2><p style={{fontSize:13,color:"#64756b",margin:0}}>{detail}</p></section>;
}

const shell:React.CSSProperties={minHeight:"100vh",background:"#f7faf7",color:"#1d3026",fontFamily:"Arial,sans-serif"};
const header:React.CSSProperties={height:70,background:"#fff",borderBottom:"1px solid #e6ede7",padding:"0 max(22px,calc((100vw - 1100px)/2))",display:"flex",justifyContent:"space-between",alignItems:"center"};
const eyebrow:React.CSSProperties={fontSize:10,fontWeight:800,letterSpacing:1.5,color:"#237453",margin:0};
const grid:React.CSSProperties={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14,marginTop:20};
const jobCard:React.CSSProperties={background:"#fff",border:"1px solid #e6ede7",borderRadius:14,padding:20,boxShadow:"0 4px 18px #193c2510"};
const tag:React.CSSProperties={fontSize:10,padding:"5px 8px",borderRadius:20,background:"#edf5ef",color:"#35664b"};
const primaryButton:React.CSSProperties={display:"inline-flex",alignItems:"center",justifyContent:"center",gap:7,background:"#176b52",color:"#fff",border:0,borderRadius:8,padding:"10px 13px",fontSize:12,fontWeight:700,cursor:"pointer"};
const secondaryButton:React.CSSProperties={display:"inline-flex",alignItems:"center",justifyContent:"center",gap:7,background:"#fff",color:"#24513b",border:"1px solid #dce8df",borderRadius:8,padding:"9px 12px",fontSize:12,fontWeight:700,cursor:"pointer"};
const searchBox:React.CSSProperties={display:"flex",alignItems:"center",gap:10,background:"#fff",border:"1px solid #e0e9e2",borderRadius:10,padding:"0 13px"};
const searchInput:React.CSSProperties={width:"100%",border:0,outline:0,padding:"13px 0",fontSize:13,background:"transparent"};
const cell:React.CSSProperties={textAlign:"left",padding:"13px 10px",borderBottom:"1px solid #edf1ed"};
