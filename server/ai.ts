import OpenAI from "openai";

const openai = process.env.OPENROUTER_API_KEY
  ? new OpenAI({
      apiKey: process.env.OPENROUTER_API_KEY,
      baseURL: "https://openrouter.ai/api/v1",
      defaultHeaders: { "X-Title": "HRNexus HR ERP" },
    })
  : null;

const MODEL = "openai/gpt-4o-mini";

async function chat(systemPrompt: string, userMessage: string): Promise<string> {
  if (!openai) return "AI features are not configured. Set OPENROUTER_API_KEY to enable.";
  try {
    const res = await openai.chat.completions.create({
      model: MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      max_tokens: 1500,
    });
    return res.choices[0]?.message?.content || "No response generated.";
  } catch (err: any) {
    console.error("AI error:", err.message);
    return `AI error: ${err.message}`;
  }
}

export async function parseResume(resumeText: string) {
  const result = await chat(
    "You are an expert HR assistant. Parse the resume and return a JSON object with fields: name, email, phone, currentCompany, currentDesignation, totalExperienceYears, skills (array), education (array), summary.",
    `Parse this resume:\n\n${resumeText}`
  );
  try { return JSON.parse(result.replace(/```json|```/g, "").trim()); } catch { return { raw: result }; }
}

export async function scoreCandidate(candidateProfile: object, jobDescription: string) {
  const result = await chat(
    "You are an expert recruiter. Score the candidate 0-100 and return JSON: {score, breakdown: {skillsMatch, experienceMatch, educationMatch}, strengths: [], concerns: [], recommendation}",
    `Candidate: ${JSON.stringify(candidateProfile)}\n\nJob: ${jobDescription}`
  );
  try { return JSON.parse(result.replace(/```json|```/g, "").trim()); } catch { return { score: 0, breakdown: {}, raw: result }; }
}

export async function generateEmailFromTemplate(templateSlug: string, context: object) {
  const result = await chat(
    "You are an HR communication expert. Generate a professional email based on the context. Return JSON: {subject, bodyHtml}",
    `Template: ${templateSlug}\nContext: ${JSON.stringify(context)}`
  );
  try { return JSON.parse(result.replace(/```json|```/g, "").trim()); } catch { return { subject: "Email", bodyHtml: result }; }
}

export async function suggestFieldMapping(headers: string[], targetFields: string[]) {
  const result = await chat(
    "You are a data mapping expert. Map source CSV headers to target fields. Return JSON: {mappings: [{sourceHeader, targetField, confidence}]}",
    `Headers: ${headers.join(", ")}\nTarget fields: ${targetFields.join(", ")}`
  );
  try { return JSON.parse(result.replace(/```json|```/g, "").trim()); } catch { return { mappings: [] }; }
}

export async function generateInsights(data: object, insightType: string) {
  return chat(
    "You are an HR analytics expert. Provide actionable insights in 3-5 bullet points based on the data provided.",
    `Type: ${insightType}\nData: ${JSON.stringify(data)}`
  );
}

export async function hrChatAssistant(question: string, context: object) {
  return chat(
    "You are HRNexus AI, an expert HR assistant for an Indian company. Answer HR questions concisely and accurately, referencing Indian labor laws where applicable. Keep responses under 200 words.",
    `Context: ${JSON.stringify(context)}\n\nQuestion: ${question}`
  );
}

export async function suggestFeedback(employeeName: string, goals: object[], rating: number) {
  return chat(
    "You are an expert HR manager. Generate constructive performance review feedback.",
    `Employee: ${employeeName}\nRating: ${rating}/5\nGoals: ${JSON.stringify(goals)}\n\nProvide: strengths, areas for improvement, and development suggestions.`
  );
}

export async function explainSalaryStructure(structure: object) {
  return chat(
    "You are a compensation expert. Explain this salary structure in simple terms for an employee.",
    `Salary structure: ${JSON.stringify(structure)}\n\nExplain each component, tax implications, and take-home calculation.`
  );
}
