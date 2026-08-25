// Background service worker for Career-Ops Chrome Extension
// Handles LLM API calls so they survive popup close / tab switch.
// Each tailoring job gets a unique sessionId to support concurrent runs.

// Track active jobs: sessionId -> { status, progress, result, error }
const activeJobs = new Map();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "startTailoring") {
    const sessionId = message.sessionId;
    handleTailoringJob(sessionId, message.payload)
      .then(() => {
        // Job done, result is in activeJobs map and storage
      })
      .catch(err => {
        activeJobs.set(sessionId, {
          status: "error",
          error: err.message
        });
      });

    // Immediately acknowledge — the popup can close now
    sendResponse({ started: true, sessionId });
    return false; // synchronous sendResponse
  }

  if (message.action === "getJobStatus") {
    const job = activeJobs.get(message.sessionId);
    sendResponse(job || { status: "unknown" });
    return false;
  }

  if (message.action === "clearJob") {
    activeJobs.delete(message.sessionId);
    sendResponse({ cleared: true });
    return false;
  }
});

async function handleTailoringJob(sessionId, payload) {
  const { jd, company, role, jobUrl } = payload;

  activeJobs.set(sessionId, { status: "working", progress: "Connecting to local Career-Ops server..." });

  try {
    const response = await fetch("http://localhost:3000/evaluate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        url: jobUrl,
        jd: jd,
        company: company,
        role: role
      })
    });

    if (!response.ok) {
      const errorJson = await response.json().catch(() => ({}));
      const errorMsg = errorJson.error || `HTTP error ${response.status}`;
      throw new Error(errorMsg);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || "Evaluation failed on server");
    }

    activeJobs.set(sessionId, {
      status: "completed",
      progress: "Done!",
      result: {
        company: result.company,
        role: result.role,
        score: result.score,
        archetype: result.archetype,
        legitimacy: result.legitimacy,
        reportPath: result.reportPath
      }
    });

  } catch (err) {
    console.error(`[career-ops] Job ${sessionId} failed:`, err);
    let errorMsg = err.message;
    if (err.message.includes("Failed to fetch") || err.message.includes("fetch failed")) {
      errorMsg = "Could not connect to the local server (http://localhost:3000). Please make sure the Career-Ops server is running: execute 'node chrome-extension/server.mjs' in your workspace.";
    }
    activeJobs.set(sessionId, { status: "error", error: errorMsg });
    throw err;
  }
}

// LLM call (same logic as popup.js, moved here for resilience)
async function callLLM(provider, apiKey, model, baseCv, profile, jd, company, role) {
  const systemPrompt = `You are a professional technical recruiter and resume writer.
Your goal is to tailor the candidate's Base CV to align perfectly with the target Job Description (JD), generate a persuasive cover letter, and evaluate their fit.

Your response MUST be a single, raw JSON object matching the following schema.
Follow these constraints strictly:
1. "score": Evaluate candidate's fit on a scale of 1 to 5 (decimals like 4.2 are allowed).
2. "archetype": Detect the career archetype (e.g. Full-Stack Developer, AI Automation Engineer).
3. "legitimacy": Signal legitimacy of the opening ("High Confidence", "Proceed with Caution", "Suspicious").
4. "cover_letter": Generate a persuasive, tailored cover letter. Highlight how the candidate's background matches the specific requirements of the JD. Focus on their experience. Write only the body text of the letter (3-4 paragraphs), as the header/footer will be added dynamically.
5. "evaluation": Generate career-ops analysis tables in standard Markdown content.
   - "role_summary": 1-sentence TL;DR role summary + core requirements.
   - "match_details": Match matrix mapping JD items to CV achievements.
   - "gaps": List of gaps between CV and JD with concrete mitigation strategies.
   - "level_strategy": Narrative strategy to position candidate's seniority.
   - "customization_plan": Top 5 CV changes made.
   - "interview_plan": Table of 6-8 mapped STAR+Reflection behavioral stories.
   - "legitimacy_details": Breakdown of legitimacy signals (description quality, layoff checks, etc.).
6. "tailoredCv": Generate the tailored resume text details:
   - "summary_text": Rewrite the Professional Summary. Inject relevant JD keywords naturally and incorporate an exit narrative. Keep it to 3-4 lines maximum.
   - "competencies": Select 6-8 core competencies matching the JD requirements.
   - "experience": Reorder and tailor the work experience bullets by JD relevance. Include all experience blocks. NEVER fabricate achievements. Only reword their real experience using the JD vocabulary where appropriate.
   - "projects": Select the top 2-3 most relevant projects from their base CV and tailor descriptions.
   - "skills": Populate categories ("frontend", "backend", "database", "devops", "ai_automation", "other") with technologies from their base CV, emphasizing those required in the JD.

Provide the response in raw JSON format matching this schema:
{
  "score": "4.5",
  "archetype": "Full-Stack Developer",
  "legitimacy": "High Confidence",
  "cover_letter": "First paragraph of cover letter...\\n\\nSecond paragraph...",
  "evaluation": {
    "role_summary": "...",
    "match_details": "...",
    "gaps": "...",
    "level_strategy": "...",
    "customization_plan": "...",
    "interview_plan": "...",
    "legitimacy_details": "..."
  },
  "tailoredCv": {
    "summary_text": "...",
    "competencies": ["Competency 1", "Competency 2", ...],
    "experience": [
      {
        "company": "Company Name",
        "period": "Dec 2025 - Present",
        "role": "Senior Software Engineer",
        "location": "City, Country (Remote)",
        "bullets": [
          "Bullet 1...",
          "Bullet 2..."
        ]
      },
      ...
    ],
    "projects": [
      {
        "title": "Project Name",
        "tech": "Tech stack...",
        "desc": "...",
        "badge": "Category"
      }
    ],
    "skills": {
      "frontend": "Angular 18+...",
      "backend": "...",
      "database": "...",
      "devops": "...",
      "ai_automation": "...",
      "other": "..."
    }
  }
}`;

  const userPrompt = `CANDIDATE NAME: ${profile.name}
TARGET ROLE: ${role}
TARGET COMPANY: ${company}

BASE CV:
${baseCv}

JOB DESCRIPTION:
${jd}`;

  let responseText = "";

  if (provider === "gemini") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: `${systemPrompt}\n\nCandidate Request:\n${userPrompt}` }]
        }],
        generationConfig: {
          responseMimeType: "application/json"
        }
      })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error?.message || `Gemini API returned status ${res.status}`);
    }

    const json = await res.json();
    responseText = json.candidates?.[0]?.content?.parts?.[0]?.text;
  } else {
    // OpenAI Provider
    const url = "https://api.openai.com/v1/chat/completions";
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        response_format: { type: "json_object" }
      })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error?.message || `OpenAI API returned status ${res.status}`);
    }

    const json = await res.json();
    responseText = json.choices?.[0]?.message?.content;
  }

  // Sanitize Markdown JSON code-block wrappers if present
  let cleanText = responseText.trim();
  if (cleanText.startsWith("```json")) {
    cleanText = cleanText.substring(7);
  } else if (cleanText.startsWith("```")) {
    cleanText = cleanText.substring(3);
  }
  if (cleanText.endsWith("```")) {
    cleanText = cleanText.substring(0, cleanText.length - 3);
  }
  cleanText = cleanText.trim();

  try {
    return JSON.parse(cleanText);
  } catch (parseErr) {
    console.error("Failed to parse LLM JSON response:", responseText);
    throw new Error("The LLM did not return valid JSON. See console for details.");
  }
}
