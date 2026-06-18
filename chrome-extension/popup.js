// Default configuration and Kaushal's Resume to pre-seed the extension
const DEFAULT_CV = `# Kaushal Shah

**Senior Software Developer | Full-Stack | Angular · .NET Core · Node.js · AI Automation**

+91 99744 42525 · kaushalshah750@gmail.com · [linkedin.com/in/mrkaushalshah](https://linkedin.com/in/mrkaushalshah) · [mrkaushalshah.com](https://mrkaushalshah.com) · Pune, India

---

## Professional Summary

Senior Full-Stack Developer with 4.5+ years of experience building enterprise-grade applications across LegalTech, FinTech, and SaaS domains. Deep expertise in Angular, .NET Core, and Node.js with a strong track record of delivering complex multi-role systems, backend migrations, and API integrations. Recently founded Sparqal Systems — building AI automation products and delivering web solutions for SMBs. Proven ability to lead modules, mentor junior developers, and own end-to-end delivery under lean constraints.

---

## Technical Skills

| Category | Technologies |
|----------|-------------|
| **Frontend** | Angular 18+, Vue.js, TypeScript, HTML5, CSS3, TailwindCSS, Bootstrap, Figma |
| **Backend** | .NET Core, C#, Node.js, Express.js, REST APIs, Supabase |
| **Database** | SQL Server, MySQL, MongoDB, Sequelize |
| **DevOps** | Azure DevOps, CI/CD Pipelines, GitHub, Docker (basic) |
| **AI / Automation** | OpenAI API, AI workflow automation, WhatsApp automation, prompt engineering |
| **Other** | Cypress (E2E Testing), Selenium, RPA, Windows Authentication, JWT, S2S Auth |

---

## Work Experience

### Senior Software Engineer | Sparqal Systems
**Dec 2025 – Present** · Surat, India (Remote)

- Founded a tech agency offering web design, web application development, and AI automation services to SMBs across the world.
- Architected and built **Sparqal Orbit** — a multi-tenant SaaS platform for Instagram DM automation and AI-powered content scheduling (Angular, Node.js, DigitalOcean).
- Delivered full-stack client projects including **V&S Apparel** (multi-tenant e-commerce, Angular + Node.js + MySQL + AWS EC2) with IP-based geo-routing and WhatsApp lead generation and **GreenStream Accounts Pvt. Ltd.** an informative website for Financial and Accounting services.
- Built internal tools: InnerDesk CRM (React + Node.js + MongoDB), Real Estate CRM, LinkedIn post scheduler, and a multi-agent system for agentic AI.
- Managed end-to-end delivery: client scoping, UI/UX, development, deployment, and post-launch support.

### Senior Software Engineer | Utterwise Technologies Pvt. Ltd.
**Aug 2025 – Dec 2025** · Pune, India

- Hired specifically to lead the restructuring of an entire legacy banking platform for JJIT Fintech Pvt. Ltd.
- Assessed existing architecture and drove the redesign of core banking modules for improved scalability and maintainability.
- Worked directly with fintech stakeholders to align technical decisions with compliance and business requirements.

### Senior Software Developer | Xperate Systems Pvt. Ltd.
**Dec 2022 – May 2025** · Pune, India

- Delivered 8+ production projects across LegalTech and enterprise domains using Angular, .NET Core, and Azure DevOps.
- Led backend migration of a VB.NET Customer Portal to .NET 9, improving scalability and building secure customer-facing APIs.
- Built a 5-stage multi-role Payment Approval System with Windows Authentication and automated approval workflows.
- Developed Speech Processing middleware integrating SpeechLive with Actionstep via S2S authentication and data mapping.
- Contributed to a 14-member team on a LegalTech Case Management System with real-time updates and email notifications.
- Led a 2-member team on the Account Request module with Actionstep API integration and RPA automation.
- Built an internal Revenue Forecasting System for financial insights with automated billing rate and invoice generation for Xperate Systems.
- Designed 5-page Figma UI for a client project; built Conflict Check identity validation system for compliance workflows.

### Software Developer | Siddhatech Software Services Pvt. Ltd.
**Oct 2021 – Dec 2022** · Pune, India

- Built frontend interfaces in Angular and Vue.js across 5 client projects spanning logistics, HRMS, finance, and e-learning.
- Migrated AngularJS codebase to Vue.js for Pagatodo (Finance), improving structure and runtime performance.
- Implemented Cypress E2E automation testing for MardomGo (cargo shipping), improving release confidence.
- Designed UI in Figma and developed employee management, timesheets, and asset management for ART HRMS (Vue.js).

---

## Key Projects

### Sparqal Orbit — Multi-tenant SaaS
**Angular, Node.js, MySQL, DigitalOcean, OpenAI**
- Instagram DM automation engine and AI content scheduling platform with 4-tier pricing model.

### V&S Apparel — E-Commerce Platform
**Angular, Node.js, MySQL, AWS EC2, Cloudflare**
- Multi-tenant apparel platform with IP-based geo-routing, INR/USD pricing, WhatsApp lead-gen, and MySQL DB partitioning.

### Pay Your Share — Bill Splitting App
**Angular, .NET Core, Azure CI/CD**
- Group expense splitting app with Google Auth, email invitations, and fully automated Azure DevOps deployment pipeline.

---

## Education

**Bachelor of Computer Application (Distance Learning)**
Himalayan University, Arunachal Pradesh`;

const DEFAULT_PROFILE = {
  name: "Kaushal Shah",
  email: "kaushalshah750@gmail.com",
  phone: "+91 99744 42525",
  location: "Pune, India",
  linkedinUrl: "https://linkedin.com/in/mrkaushalshah",
  linkedinDisplay: "linkedin.com/in/mrkaushalshah",
  portfolioUrl: "https://mrkaushalshah.com",
  portfolioDisplay: "mrkaushalshah.com"
};

const MODELS_BY_PROVIDER = {
  gemini: [
    { value: "gemini-2.5-flash", name: "gemini-2.5-flash (Default)" },
    { value: "gemini-1.5-pro", name: "gemini-1.5-pro (Higher Quality)" },
    { value: "gemini-1.5-flash", name: "gemini-1.5-flash" }
  ],
  openai: [
    { value: "gpt-4o-mini", name: "gpt-4o-mini (Default)" },
    { value: "gpt-4o", name: "gpt-4o (Higher Quality)" }
  ]
};

// UI Elements
const tabs = document.querySelectorAll(".tab-btn");
const panels = document.querySelectorAll(".panel");
const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const logContainer = document.getElementById("log-container");
const logBody = document.getElementById("log-body");

// Initialize Popup
document.addEventListener("DOMContentLoaded", async () => {
  setupTabs();
  setupPasswordToggle();
  await loadStoredData();
  setupProviderChangeListener();
  setupActionButtons();
});

// Logger helper
function log(message, type = "info") {
  logContainer.classList.remove("hidden");
  const entry = document.createElement("div");
  entry.className = `log-entry ${type}`;
  entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
  logBody.appendChild(entry);
  logBody.scrollTop = logBody.scrollHeight;
}

function clearLogs() {
  logBody.innerHTML = "";
  logContainer.classList.add("hidden");
}

function setStatus(status, text) {
  statusDot.className = `dot ${status}`;
  statusText.textContent = text;
}

// Tab navigation
function setupTabs() {
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      panels.forEach(p => p.classList.remove("active"));
      
      tab.classList.add("active");
      const targetPanel = document.getElementById(tab.dataset.tab);
      targetPanel.classList.add("active");
    });
  });
}

// Toggle API Key visibility
function setupPasswordToggle() {
  const toggleBtn = document.getElementById("btn-toggle-api-key");
  const apiKeyInput = document.getElementById("api-key");
  
  toggleBtn.addEventListener("click", () => {
    if (apiKeyInput.type === "password") {
      apiKeyInput.type = "text";
      toggleBtn.textContent = "🙈";
    } else {
      apiKeyInput.type = "password";
      toggleBtn.textContent = "👁️";
    }
  });
}

// Load configurations from storage
async function loadStoredData() {
  const data = await chrome.storage.local.get([
    "baseCv", "profile", "apiProvider", "apiKey", "apiModel"
  ]);

  // Seed storage with defaults if not present
  let baseCv = data.baseCv;
  let profile = data.profile;

  if (!baseCv) {
    baseCv = DEFAULT_CV;
    await chrome.storage.local.set({ baseCv });
  }
  if (!profile) {
    profile = DEFAULT_PROFILE;
    await chrome.storage.local.set({ profile });
  }

  // Load Base CV
  document.getElementById("base-cv").value = baseCv;

  // Load Profile
  document.getElementById("prof-name").value = profile.name || "";
  document.getElementById("prof-email").value = profile.email || "";
  document.getElementById("prof-phone").value = profile.phone || "";
  document.getElementById("prof-location").value = profile.location || "";
  document.getElementById("prof-linkedin-url").value = profile.linkedinUrl || "";
  document.getElementById("prof-linkedin-display").value = profile.linkedinDisplay || "";
  document.getElementById("prof-portfolio-url").value = profile.portfolioUrl || "";
  document.getElementById("prof-portfolio-display").value = profile.portfolioDisplay || "";

  // Load API Config
  const provider = data.apiProvider || "gemini";
  document.getElementById("api-provider").value = provider;
  document.getElementById("api-key").value = data.apiKey || "";

  updateModelOptions(provider);
  if (data.apiModel) {
    document.getElementById("api-model").value = data.apiModel;
  }
}

// Update model dropdown options
function updateModelOptions(provider) {
  const modelSelect = document.getElementById("api-model");
  modelSelect.innerHTML = "";
  
  const options = MODELS_BY_PROVIDER[provider] || [];
  options.forEach(opt => {
    const el = document.createElement("option");
    el.value = opt.value;
    el.textContent = opt.name;
    modelSelect.appendChild(el);
  });
}

function setupProviderChangeListener() {
  const providerSelect = document.getElementById("api-provider");
  providerSelect.addEventListener("change", (e) => {
    updateModelOptions(e.target.value);
  });
}

// Save inputs & Trigger tailoring
function setupActionButtons() {
  // Clear Logs
  document.getElementById("btn-clear-logs").addEventListener("click", clearLogs);

  // Save CV
  document.getElementById("btn-save-cv").addEventListener("click", async () => {
    const cvText = document.getElementById("base-cv").value;
    await chrome.storage.local.set({ baseCv: cvText });
    showToast("toast-cv-saved");
  });

  // Save Profile
  document.getElementById("btn-save-profile").addEventListener("click", async () => {
    const profile = {
      name: document.getElementById("prof-name").value,
      email: document.getElementById("prof-email").value,
      phone: document.getElementById("prof-phone").value,
      location: document.getElementById("prof-location").value,
      linkedinUrl: document.getElementById("prof-linkedin-url").value,
      linkedinDisplay: document.getElementById("prof-linkedin-display").value,
      portfolioUrl: document.getElementById("prof-portfolio-url").value,
      portfolioDisplay: document.getElementById("prof-portfolio-display").value
    };
    await chrome.storage.local.set({ profile });
    showToast("toast-profile-saved");
  });

  // Save API
  document.getElementById("btn-save-api").addEventListener("click", async () => {
    const provider = document.getElementById("api-provider").value;
    const apiKey = document.getElementById("api-key").value;
    const model = document.getElementById("api-model").value;

    await chrome.storage.local.set({
      apiProvider: provider,
      apiKey: apiKey,
      apiModel: model
    });
    showToast("toast-api-saved");
  });

  // Scrape Active Tab JD
  document.getElementById("btn-scrape").addEventListener("click", async () => {
    setStatus("working", "Scraping page...");
    log("Requesting content script to scan DOM...", "info");
    
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) {
        log("No active tab found.", "error");
        setStatus("error", "Failed");
        return;
      }

      // Execute content script if not already injected
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["content.js"]
        });
      } catch (e) {
        // Content script might already be there
      }

      chrome.tabs.sendMessage(tab.id, { action: "extractJobDescription" }, (response) => {
        if (chrome.runtime.lastError) {
          log(`Failed to contact content script: ${chrome.runtime.lastError.message}. Try reloading the page.`, "error");
          setStatus("error", "Error");
          return;
        }

        if (response && response.error) {
          log(response.error, "warning");
          setStatus("idle", "Ready");
        } else if (response && response.text) {
          document.getElementById("job-desc").value = response.text;
          log(`Successfully extracted JD from ${response.source}!`, "success");
          
          // Autofill company & title from page title
          const title = response.title || "";
          parseJobTitleAndCompany(title);
          setStatus("idle", "Scraped");
        }
      });
    } catch (err) {
      log(`Extraction failed: ${err.message}`, "error");
      setStatus("error", "Failed");
    }
  });

  // Tailor Resume Trigger — delegates to background service worker
  document.getElementById("btn-tailor").addEventListener("click", async () => {
    const jd = document.getElementById("job-desc").value.trim();
    const company = document.getElementById("company-name").value.trim() || "Target-Company";
    const role = document.getElementById("role-title").value.trim() || "Target-Role";

    if (!jd) {
      log("Please paste or scrape a job description first.", "warning");
      return;
    }

    clearLogs();
    setStatus("working", "Evaluating...");
    log(`Initializing Career-Ops evaluation for ${role} at ${company}...`, "info");

    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const jobUrl = activeTab ? activeTab.url : "N/A";

      // Generate unique session ID for this job
      const sessionId = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

      log("Delegating evaluation to local Career-Ops pipeline...", "info");

      // Dispatch to background service worker
      chrome.runtime.sendMessage({
        action: "startTailoring",
        sessionId: sessionId,
        payload: { jd, company, role, jobUrl }
      }, (response) => {
        if (chrome.runtime.lastError) {
          log(`Failed to start evaluation: ${chrome.runtime.lastError.message}`, "error");
          setStatus("error", "Failed");
          return;
        }
        if (response && response.started) {
          log("✅ Evaluation started in background...", "success");
        }
      });

      // Poll the background worker for status updates
      const pollInterval = setInterval(async () => {
        try {
          chrome.runtime.sendMessage(
            { action: "getJobStatus", sessionId: sessionId },
            (job) => {
              if (chrome.runtime.lastError || !job) {
                // Popup may be reconnecting, keep polling
                return;
              }

              if (job.status === "working") {
                log(job.progress || "Processing...", "info");
              } else if (job.status === "completed") {
                clearInterval(pollInterval);
                log("🎉 Evaluation complete!", "success");
                log(`-------------------------------------------`, "info");
                log(`Company: ${job.result.company}`, "info");
                log(`Role: ${job.result.role}`, "info");
                log(`Score: ${job.result.score}/5`, "info");
                log(`Archetype: ${job.result.archetype}`, "info");
                log(`Legitimacy: ${job.result.legitimacy}`, "info");
                log(`Report saved: ${job.result.reportPath}`, "success");
                log(`-------------------------------------------`, "info");
                log("Saved to data/applications.md automatically.", "success");
                log("💡 Now, open this IDE/CLI chat to tailor the CV or cover letter with the best quality!", "success");
                setStatus("idle", "Completed");
                // Clean up job entry
                chrome.runtime.sendMessage({ action: "clearJob", sessionId });
              } else if (job.status === "error") {
                clearInterval(pollInterval);
                log(`Evaluation failed: ${job.error}`, "error");
                setStatus("error", "Failed");
                chrome.runtime.sendMessage({ action: "clearJob", sessionId });
              }
            }
          );
        } catch {
          // Popup closed — that's fine, background worker continues
          clearInterval(pollInterval);
        }
      }, 2000);

    } catch (err) {
      log(`Evaluation failed: ${err.message}`, "error");
      setStatus("error", "Failed");
    }
  });
}

// Try parsing company and role title from page title
function parseJobTitleAndCompany(pageTitle) {
  let company = "";
  let role = "";

  if (pageTitle.includes(" at ")) {
    const parts = pageTitle.split(" at ");
    role = parts[0].trim();
    company = parts[1].split("|")[0].split("-")[0].trim();
  } else if (pageTitle.includes(" - ")) {
    const parts = pageTitle.split(" - ");
    if (parts[0].toLowerCase().includes("career") || parts[0].toLowerCase().includes("job")) {
      role = parts[1].trim();
      company = parts[0].trim();
    } else {
      role = parts[0].trim();
      company = parts[1].trim();
    }
  }

  if (company) document.getElementById("company-name").value = company;
  if (role) document.getElementById("role-title").value = role;
}

// Toast alerts helper
function showToast(id) {
  const toast = document.getElementById(id);
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2000);
}

// Make LLM request
async function callLLM(provider, apiKey, model, baseCv, profile, jd, company, role) {
  const systemPrompt = `You are a professional technical recruiter and resume writer.
Your goal is to tailor the candidate's Base CV to align perfectly with the target Job Description (JD), generate a persuasive cover letter, and evaluate their fit.

Your response MUST be a single, raw JSON object matching the following schema.
Follow these constraints strictly:
1. "score": Evaluate candidate's fit on a scale of 1 to 5 (decimals like 4.2 are allowed).
2. "archetype": Detect the career archetype (e.g. Full-Stack Developer, AI Automation Engineer).
3. "legitimacy": Signal legitimacy of the opening ("High Confidence", "Proceed with Caution", "Suspicious").
4. "cover_letter": Generate a persuasive, tailored cover letter. Highlight how the candidate's background matches the specific requirements of the JD. Focus on their experience (e.g., Angular, .NET Core, Node.js, and Sparqal Systems agency achievements). Write only the body text of the letter (3-4 paragraphs), as the header/footer will be added dynamically.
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
  "cover_letter": "First paragraph of cover letter...\n\nSecond paragraph...",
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
        "company": "Sparqal Systems",
        "period": "Dec 2025 - Present",
        "role": "Senior Software Engineer",
        "location": "Surat, India (Remote)",
        "bullets": [
          "Bullet 1...",
          "Bullet 2..."
        ]
      },
      ...
    ],
    "projects": [
      {
        "title": "Sparqal Orbit",
        "tech": "Angular, Node.js...",
        "desc": "...",
        "badge": "DM Automation"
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

  // Parse and return the JSON
  try {
    return JSON.parse(cleanText);
  } catch (parseErr) {
    console.error("Failed to parse LLM JSON response:", responseText);
    throw new Error("The LLM did not return valid JSON. See console for details.");
  }
}
