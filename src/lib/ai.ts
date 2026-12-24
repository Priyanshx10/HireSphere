import OpenAI from "openai";
import { z } from "zod";

const responseSchema = z.object({
  score: z.number().int().min(0).max(100),
  matchedSkills: z.array(z.string()).default([]),
  missingSkills: z.array(z.string()).default([]),
  explanation: z.string().max(1000).default("Skills-based match."),
});

const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
export async function scoreJobMatch(input: {
  candidateSkills: string[];
  candidateHeadline?: string | null;
  jobTitle: string;
  jobDescription: string;
  requiredSkills: string[];
}) {
  const candidateSkills = [...new Set(input.candidateSkills.map(normalize).filter(Boolean))];
  const requiredSkills = [...new Set(input.requiredSkills.map(normalize).filter(Boolean))];
  const candidateSet = new Set(candidateSkills);
  const requiredSet = new Set(requiredSkills);
  const overlap = requiredSkills.filter(skill => candidateSet.has(skill));
  const fallback = {
    score: requiredSkills.length ? Math.round(overlap.length / requiredSkills.length * 100) : 50,
    matchedSkills: overlap,
    missingSkills: requiredSkills.filter(skill => !candidateSet.has(skill)),
    explanation: "Rule-based skills overlap. Configure OPENAI_API_KEY for an AI explanation.",
  };

  if (!process.env.OPENAI_API_KEY) return fallback;

  try {
    const ai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 15_000, maxRetries: 1 });
    const result = await ai.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "Assess job-related skills only. Never infer protected traits or personal characteristics. Return JSON with score integer 0-100, matchedSkills string[], missingSkills string[], explanation string. Only use skills present in the supplied candidate and job skill lists.",
        },
        { role: "user", content: JSON.stringify(input) },
      ],
    });

    const parsed = responseSchema.safeParse(JSON.parse(result.choices[0]?.message.content || "{}"));
    if (!parsed.success) return fallback;

    // Never return model-invented skills that are not in the candidate/job input.
    const matchedSkills = parsed.data.matchedSkills.map(normalize)
      .filter(skill => requiredSet.has(skill) && candidateSet.has(skill));
    const missingSkills = requiredSkills.filter(skill => !matchedSkills.includes(skill));
    return {
      score: parsed.data.score,
      matchedSkills,
      missingSkills,
      explanation: parsed.data.explanation || "Skills-based match.",
    };
  } catch (error) {
    console.error("AI match provider failed; returning deterministic score", error);
    return fallback;
  }
}
