import OpenAI from "openai";
export async function scoreJobMatch(input:{candidateSkills:string[];candidateHeadline?:string|null;jobTitle:string;jobDescription:string;requiredSkills:string[]}){
 const skills=input.candidateSkills.map(x=>x.toLowerCase()),required=input.requiredSkills.map(x=>x.toLowerCase());
 const overlap=required.filter(x=>skills.some(y=>y.includes(x)||x.includes(y))),baseline=required.length?Math.round(overlap.length/required.length*100):50;
 if(!process.env.OPENAI_API_KEY)return{score:baseline,matchedSkills:overlap,missingSkills:required.filter(x=>!overlap.includes(x)),explanation:"Rule-based skills overlap. Configure OPENAI_API_KEY for AI explanations."};
 const ai=new OpenAI({apiKey:process.env.OPENAI_API_KEY});
 const result=await ai.chat.completions.create({model:process.env.OPENAI_MODEL||"gpt-4o-mini",response_format:{type:"json_object"},messages:[
 {role:"system",content:"Assess job-related skills only. Never infer protected traits. Return JSON with score integer 0-100, matchedSkills string[], missingSkills string[], explanation string."},
 {role:"user",content:JSON.stringify(input)}]});
 try{const data=JSON.parse(result.choices[0]?.message.content||"{}");return{score:Math.max(0,Math.min(100,Number(data.score)||baseline)),matchedSkills:Array.isArray(data.matchedSkills)?data.matchedSkills:overlap,missingSkills:Array.isArray(data.missingSkills)?data.missingSkills:[],explanation:String(data.explanation||"Skills-based match.")};}
 catch{return{score:baseline,matchedSkills:overlap,missingSkills:required.filter(x=>!overlap.includes(x)),explanation:"Rule-based fallback match."};}
}
