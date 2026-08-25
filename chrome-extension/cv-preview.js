document.addEventListener("DOMContentLoaded", async () => {
  try {
    // Extract sessionId from URL query params
    const urlParams = new URLSearchParams(window.location.search);
    const sessionId = urlParams.get("session");

    let data;

    if (sessionId) {
      // Session-scoped keys (new concurrent-safe path)
      const keys = [
        `job_${sessionId}_tailoredCv`,
        `job_${sessionId}_profile`,
        `job_${sessionId}_targetCompany`,
        `job_${sessionId}_targetRole`,
        `job_${sessionId}_baseCv`,
        `job_${sessionId}_evaluation`,
        `job_${sessionId}_score`,
        `job_${sessionId}_legitimacy`,
        `job_${sessionId}_archetype`,
        `job_${sessionId}_jobUrl`,
        `job_${sessionId}_coverLetter`,
        `job_${sessionId}_jd`
      ];
      const raw = await chrome.storage.local.get(keys);
      data = {
        tailoredCv: raw[`job_${sessionId}_tailoredCv`],
        profile: raw[`job_${sessionId}_profile`],
        targetCompany: raw[`job_${sessionId}_targetCompany`],
        targetRole: raw[`job_${sessionId}_targetRole`],
        baseCv: raw[`job_${sessionId}_baseCv`],
        evaluation: raw[`job_${sessionId}_evaluation`],
        score: raw[`job_${sessionId}_score`],
        legitimacy: raw[`job_${sessionId}_legitimacy`],
        archetype: raw[`job_${sessionId}_archetype`],
        jobUrl: raw[`job_${sessionId}_jobUrl`],
        coverLetter: raw[`job_${sessionId}_coverLetter`],
        jd: raw[`job_${sessionId}_jd`]
      };
    } else {
      // Legacy fallback: read old global keys (backward compat)
      data = await chrome.storage.local.get([
        "tailoredCv", "profile", "targetCompany", "targetRole", "baseCv",
        "evaluation", "score", "legitimacy", "archetype", "jobUrl", "coverLetter"
      ]);
    }

    const tailored = data.tailoredCv;
    const evaluation = data.evaluation;
    const coverLetter = data.coverLetter;
    const profile = data.profile || {
      name: "Candidate",
      email: "",
      phone: "",
      location: "",
      linkedinUrl: "",
      linkedinDisplay: "",
      portfolioUrl: "",
      portfolioDisplay: ""
    };
    const company = data.targetCompany || "Company";
    const role = data.targetRole || "Role";
    const baseCvText = data.baseCv || "";

    if (!tailored) {
      document.body.innerHTML = `<div style="color: #ef4444; padding: 40px; font-family: sans-serif; background: #0f0f15; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center;">
        <h2>Error: No tailored CV data found.</h2>
        <p style="color: #9ca3af; margin-top: 10px;">Please open the extension popup, paste a Job Description, and click "Tailor CV".</p>
      </div>`;
      return;
    }

    // 2. Set Preview Control Bar details
    document.getElementById("preview-title").textContent = `CV: ${profile.name} — ${company}`;
    document.getElementById("preview-meta").textContent = `Tailored for ${role} | Match Score: ${data.score || 'N/A'}/5`;
    // document.title = `CV_${profile.name.replace(/\s+/g, "_")}_${company.replace(/\s+/g, "_")}_${new Date().toISOString().split('T')[0]}`;
    document.title = `${profile.name.replace(/\s+/g, "_")}_CV_${company.replace(/\s+/g, "_")}`;

    // 3. Populate Header (CV Tab)
    document.getElementById("cv-name").textContent = profile.name;
    const contactRow = document.getElementById("cv-contact");

    let contactHtml = "";
    if (profile.phone) contactHtml += `<span>${profile.phone}</span>`;
    if (profile.email) {
      if (contactHtml) contactHtml += `<span class="separator">|</span>`;
      contactHtml += `<span>${profile.email}</span>`;
    }
    if (profile.linkedinUrl) {
      if (contactHtml) contactHtml += `<span class="separator">|</span>`;
      contactHtml += `<a href="${profile.linkedinUrl}">${profile.linkedinDisplay || "LinkedIn"}</a>`;
    }
    if (profile.portfolioUrl) {
      if (contactHtml) contactHtml += `<span class="separator">|</span>`;
      contactHtml += `<a href="${profile.portfolioUrl}">${profile.portfolioDisplay || "Portfolio"}</a>`;
    }
    if (profile.location) {
      if (contactHtml) contactHtml += `<span class="separator">|</span>`;
      contactHtml += `<span>${profile.location}</span>`;
    }
    contactRow.innerHTML = contactHtml;

    // 4. Populate Professional Summary
    document.getElementById("cv-summary").textContent = tailored.summary_text;

    // 5. Populate Core Competencies
    const competenciesContainer = document.getElementById("cv-competencies");
    competenciesContainer.innerHTML = "";
    if (Array.isArray(tailored.competencies)) {
      tailored.competencies.forEach(comp => {
        const span = document.createElement("span");
        span.className = "competency-tag";
        span.textContent = comp;
        competenciesContainer.appendChild(span);
      });
    }

    // 6. Populate Work Experience
    const experienceContainer = document.getElementById("cv-experience");
    experienceContainer.innerHTML = "";
    if (Array.isArray(tailored.experience)) {
      tailored.experience.forEach(job => {
        const jobDiv = document.createElement("div");
        jobDiv.className = "job";

        const jobHeader = document.createElement("div");
        jobHeader.className = "job-header";
        jobHeader.innerHTML = `<span class="job-company">${job.company}</span>
                               <span class="job-period">${job.period}</span>`;

        const jobSubHeader = document.createElement("div");
        jobSubHeader.className = "job-role";
        jobSubHeader.innerHTML = `${job.role} <span class="job-location">| ${job.location || ""}</span>`;

        const bulletList = document.createElement("ul");
        if (Array.isArray(job.bullets)) {
          job.bullets.forEach(bullet => {
            const li = document.createElement("li");
            let formattedText = bullet.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
            li.innerHTML = formattedText;
            bulletList.appendChild(li);
          });
        }

        jobDiv.appendChild(jobHeader);
        jobDiv.appendChild(jobSubHeader);
        jobDiv.appendChild(bulletList);
        experienceContainer.appendChild(jobDiv);
      });
    }

    // 7. Populate Key Projects
    const projectsContainer = document.getElementById("cv-projects");
    projectsContainer.innerHTML = "";
    if (Array.isArray(tailored.projects)) {
      tailored.projects.forEach(proj => {
        const projDiv = document.createElement("div");
        projDiv.className = "project";

        const titleRow = document.createElement("div");
        titleRow.className = "project-title-row";
        titleRow.innerHTML = `<span class="project-title">${proj.title}</span>`;
        if (proj.badge) {
          titleRow.innerHTML += `<span class="project-badge">${proj.badge}</span>`;
        }

        const desc = document.createElement("div");
        desc.className = "project-desc";
        desc.textContent = proj.desc;

        const tech = document.createElement("div");
        tech.className = "project-tech";
        tech.innerHTML = `<strong>Technologies:</strong> ${proj.tech}`;

        projDiv.appendChild(titleRow);
        projDiv.appendChild(desc);
        projDiv.appendChild(tech);
        projectsContainer.appendChild(projDiv);
      });
    }

    // 8. Load static Education & Certifications
    populateEducationAndCerts(baseCvText);

    // 9. Populate Skills grid
    const skillsContainer = document.getElementById("cv-skills");
    skillsContainer.innerHTML = "";
    if (tailored.skills) {
      const categories = [
        { key: "frontend", name: "Frontend" },
        { key: "backend", name: "Backend" },
        { key: "database", name: "Database" },
        { key: "devops", name: "DevOps" },
        { key: "ai_automation", name: "AI / Automation" },
        { key: "other", name: "Other" }
      ];

      categories.forEach(cat => {
        const skillsText = tailored.skills[cat.key];
        if (skillsText) {
          const item = document.createElement("div");
          item.className = "skill-item";
          item.innerHTML = `<span class="skill-category">${cat.name}:</span> ${skillsText}`;
          skillsContainer.appendChild(item);
        }
      });
    }

    // 10. Generate Cover Letter HTML Canvas
    generateCoverLetterCanvas(coverLetter, profile, company, role);

    // 11. Generate Fit Evaluation HTML
    generateFitEvaluationReport(data, company, role);

    // 11b. Initialize AI Chat
    initializeChat(data, profile, company, role, baseCvText);

    // 12. Tab Toggling Logic
    const btnViewCv = document.getElementById("btn-view-cv");
    const btnViewLetter = document.getElementById("btn-view-letter");
    const btnViewEval = document.getElementById("btn-view-eval");
    const btnViewChat = document.getElementById("btn-view-chat");

    const cvView = document.getElementById("cv-view");
    const letterView = document.getElementById("letter-view");
    const evalView = document.getElementById("eval-view");
    const chatView = document.getElementById("chat-view");

    const allTabBtns = [btnViewCv, btnViewLetter, btnViewEval, btnViewChat];
    const allViews = [cvView, letterView, evalView, chatView];

    function switchTab(activeBtn, activeView, printClass) {
      allTabBtns.forEach(b => b.classList.remove("active"));
      allViews.forEach(v => v.style.display = "none");
      activeBtn.classList.add("active");
      activeView.style.display = "flex";
      document.body.className = printClass;
    }

    btnViewCv.addEventListener("click", () => switchTab(btnViewCv, cvView, "print-cv"));
    btnViewLetter.addEventListener("click", () => switchTab(btnViewLetter, letterView, "print-letter"));
    btnViewEval.addEventListener("click", () => switchTab(btnViewEval, evalView, ""));
    btnViewChat.addEventListener("click", () => {
      switchTab(btnViewChat, chatView, "");
      // Focus chat input when switching to chat tab
      document.getElementById("chat-input").focus();
    });

    // 13. Local Sidecar Sync Logic
    const btnSync = document.getElementById("btn-sync-repo");
    btnSync.addEventListener("click", async () => {
      btnSync.disabled = true;
      btnSync.innerHTML = "<span>⏳</span> Syncing...";

      const payload = {
        company,
        role,
        url: data.jobUrl || "",
        score: data.score || "",
        legitimacy: data.legitimacy || "",
        archetype: data.archetype || "",
        evaluation: evaluation || {},
        coverLetter: coverLetter || "",
        tailoredCv: tailored,
        profile: profile
      };

      try {
        const res = await fetch("http://localhost:3000/save", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          throw new Error(`Sync server returned ${res.status}`);
        }

        const resData = await res.json();
        btnSync.innerHTML = `<span>✅</span> Synced (#${resData.number})`;
        btnSync.style.background = "#22c55e";
        alert(`Successfully synchronized with local career-ops repository!\n\nGenerated report: reports/${resData.reportFile}\nUpdated tracker: data/applications.md`);
      } catch (err) {
        console.error("Sync failed:", err);
        btnSync.disabled = false;
        btnSync.innerHTML = "<span>❌</span> Sync Failed";

        alert(`Failed to sync to career-ops workspace.\n\nReason: Local sidecar server is not running.\n\nTo start it:\n1. Open your terminal in the career-ops directory.\n2. Run: node chrome-extension/server.mjs\n3. Try clicking "Sync to Repo" again!`);
      }
    });

    // 14. Print & Close
    document.getElementById("btn-print-pdf").addEventListener("click", () => {
      window.print();
    });

    document.getElementById("btn-close-preview").addEventListener("click", () => {
      // Clean up session-scoped storage when closing
      if (sessionId) {
        const keysToRemove = [
          `job_${sessionId}_tailoredCv`,
          `job_${sessionId}_evaluation`,
          `job_${sessionId}_score`,
          `job_${sessionId}_legitimacy`,
          `job_${sessionId}_archetype`,
          `job_${sessionId}_coverLetter`,
          `job_${sessionId}_targetCompany`,
          `job_${sessionId}_targetRole`,
          `job_${sessionId}_jobUrl`,
          `job_${sessionId}_baseCv`,
          `job_${sessionId}_profile`,
          `job_${sessionId}_jd`
        ];
        chrome.storage.local.remove(keysToRemove);
      }
      window.close();
    });

  } catch (err) {
    console.error("Preview render error:", err);
  }
});

// Render Cover Letter
function generateCoverLetterCanvas(bodyText, profile, company, role) {
  const container = document.getElementById("letter-canvas");

  if (!bodyText) {
    container.innerHTML = `<div style="padding: 20px; color: #ef4444;">No Cover Letter was generated. Ensure your AI Model supports the extended request.</div>`;
    return;
  }

  const todayStr = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });

  let contactHtml = "";
  if (profile.phone) contactHtml += `${profile.phone}`;
  if (profile.email) {
    if (contactHtml) contactHtml += ` &nbsp;·&nbsp; `;
    contactHtml += `${profile.email}`;
  }
  if (profile.location) {
    if (contactHtml) contactHtml += ` &nbsp;·&nbsp; `;
    contactHtml += `${profile.location}`;
  }

  container.innerHTML = `
    <div class="avoid-break" style="max-width: 600px; margin: 0 auto; display: flex; flex-direction: column; height: 100%; justify-content: flex-start; padding-top: 20px;">
      <!-- Header -->
      <div style="margin-bottom: 30px; border-bottom: 1px solid #e2e8f0; padding-bottom: 15px;">
        <h2 style="font-family: 'Space Grotesk', sans-serif; font-size: 24px; font-weight: 700; color: #1a1a2e; margin-bottom: 6px;">${profile.name}</h2>
        <div style="font-size: 10px; color: #64748b; font-family: 'DM Sans', sans-serif;">
          ${contactHtml}
        </div>
      </div>
      
      <!-- Date -->
      <div style="margin-bottom: 25px; font-size: 10.5px; color: #64748b;">
        ${todayStr}
      </div>

      <!-- Addressee -->
      <div style="margin-bottom: 25px; font-size: 11px; line-height: 1.4; color: #334155;">
        <strong>Hiring Committee / Technical Recruiter</strong><br>
        ${company}<br>
        Web: ${profile.portfolioUrl || ""}
      </div>

      <!-- Subject -->
      <div style="margin-bottom: 20px; font-family: 'Space Grotesk', sans-serif; font-size: 12px; font-weight: 700; color: #1e293b; text-transform: uppercase; letter-spacing: 0.02em;">
        Subject: Application for ${role} Role
      </div>

      <!-- Body Content -->
      <div style="font-family: 'DM Sans', sans-serif; font-size: 11px; line-height: 1.65; color: #334155; white-space: pre-line; margin-bottom: 35px; text-align: justify;">
Dear Hiring Team,

${bodyText.trim()}
      </div>

      <!-- Sign-off -->
      <div style="font-family: 'DM Sans', sans-serif; font-size: 11px; line-height: 1.5; color: #334155;">
        Sincerely,<br><br><br>
        <strong>${profile.name}</strong>
      </div>
    </div>
  `;
}

// Fit Evaluation Renderer
function generateFitEvaluationReport(data, company, role) {
  const canvas = document.getElementById("report-canvas");
  const evalData = data.evaluation;

  if (!evalData) {
    canvas.innerHTML = `<div style="padding: 20px; color: #ef4444;">No evaluation fit report data was generated. Only CV tailoring was configured.</div>`;
    return;
  }

  const today = new Date().toISOString().split('T')[0];
  let md = `# Evaluation Fit Report: ${company} — ${role}

**Date:** ${today}
**Archetype:** ${data.archetype || 'N/A'}
**Score:** ${data.score || 'N/A'}/5
**Legitimacy:** ${data.legitimacy || 'N/A'}
**URL:** ${data.jobUrl || 'N/A'}

---

## A) Role Summary
${evalData.role_summary || 'N/A'}

## B) Match with CV
${evalData.match_details || 'N/A'}

### Gaps & Mitigations
${evalData.gaps || 'N/A'}

## C) Level and Strategy
${evalData.level_strategy || 'N/A'}

## D) Customization Plan
${evalData.customization_plan || 'N/A'}

## E) Interview Plan (STAR Stories)
${evalData.interview_plan || 'N/A'}

## F) Posting Legitimacy Signals
${evalData.legitimacy_details || 'N/A'}
`;

  canvas.innerHTML = parseMarkdownToHtml(md);
}

// Lightweight Markdown-to-HTML parser
function parseMarkdownToHtml(md) {
  if (!md) return "";

  const lines = md.split("\n");
  let html = "";
  let inList = false;
  let inTable = false;
  let tableRows = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();

    // Handle Tables
    if (line.startsWith("|")) {
      if (/^[|\s-]+$/.test(line)) {
        continue;
      }

      const cells = line.split("|").slice(1, -1).map(c => c.trim());
      tableRows.push(cells);
      inTable = true;
      continue;
    } else if (inTable) {
      html += compileHtmlTable(tableRows);
      tableRows = [];
      inTable = false;
    }

    // Close lists
    if (!line.startsWith("-") && inList) {
      html += "</ul>";
      inList = false;
    }

    if (line.length === 0) {
      continue;
    }

    // Headers
    if (line.startsWith("### ")) {
      html += `<h3>${inlineFormatting(line.substring(4))}</h3>`;
    } else if (line.startsWith("## ")) {
      html += `<h2>${inlineFormatting(line.substring(3))}</h2>`;
    } else if (line.startsWith("# ")) {
      html += `<h1>${inlineFormatting(line.substring(2))}</h1>`;
    }
    // Blockquote
    else if (line.startsWith("> ")) {
      html += `<blockquote>${inlineFormatting(line.substring(2))}</blockquote>`;
    }
    // List item
    else if (line.startsWith("- ")) {
      if (!inList) {
        html += "<ul>";
        inList = true;
      }
      html += `<li>${inlineFormatting(line.substring(2))}</li>`;
    }
    // Normal paragraph
    else {
      html += `<p>${inlineFormatting(line)}</p>`;
    }
  }

  if (inList) html += "</ul>";
  if (inTable) html += compileHtmlTable(tableRows);

  return html;
}

function inlineFormatting(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/`(.*?)`/g, "<code>$1</code>");
}

function compileHtmlTable(rows) {
  if (rows.length === 0) return "";
  let html = "<table><thead><tr>";

  rows[0].forEach(cell => {
    html += `<th>${inlineFormatting(cell)}</th>`;
  });
  html += "</tr></thead><tbody>";

  for (let i = 1; i < rows.length; i++) {
    html += "<tr>";
    rows[i].forEach(cell => {
      html += `<td>${inlineFormatting(cell)}</td>`;
    });
    html += "</tr>";
  }

  html += "</tbody></table>";
  return html;
}

// Extraction helper for static fields from Markdown baseCv
function populateEducationAndCerts(markdownText) {
  const eduContainer = document.getElementById("cv-education");
  const certContainer = document.getElementById("cv-certifications");
  const certSection = document.getElementById("section-certs");

  if (!markdownText) return;

  const lines = markdownText.split("\n");
  let inEducation = false;
  let inCerts = false;
  let eduLines = [];
  let certLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (line.match(/^##\s+Education/i)) {
      inEducation = true;
      inCerts = false;
      continue;
    }

    if (line.match(/^##\s+Certifications/i)) {
      inCerts = true;
      inEducation = false;
      continue;
    }

    if (line.startsWith("##") && !line.match(/^##\s+Education/i) && !line.match(/^##\s+Certifications/i)) {
      inEducation = false;
      inCerts = false;
    }

    if (inEducation && line.length > 0 && !line.startsWith("---")) {
      eduLines.push(lines[i]);
    }

    if (inCerts && line.length > 0 && !line.startsWith("---")) {
      certLines.push(lines[i]);
    }
  }

  // Populate Education HTML
  if (eduLines.length > 0) {
    eduContainer.innerHTML = "";
    let html = "";
    let currentItem = null;

    eduLines.forEach(line => {
      const trimmed = line.trim();
      if (trimmed.startsWith("**")) {
        if (currentItem) html += renderEduItem(currentItem);
        currentItem = {
          degree: trimmed.replace(/\*\*/g, ""),
          org: "",
          year: "",
          desc: ""
        };
      } else if (currentItem) {
        if (!currentItem.org) {
          currentItem.org = trimmed;
        } else {
          currentItem.desc += (currentItem.desc ? " " : "") + trimmed;
        }
      }
    });
    if (currentItem) html += renderEduItem(currentItem);
    eduContainer.innerHTML = html || `<div class="edu-item"><div class="edu-desc">${eduLines.join("<br>")}</div></div>`;
  }

  // Populate Certifications HTML
  if (certLines.length > 0) {
    certSection.style.display = "block";
    certContainer.innerHTML = "";
    let html = "";

    certLines.forEach(line => {
      const trimmed = line.trim();
      if (trimmed.startsWith("-") || trimmed.startsWith("*")) {
        const text = trimmed.substring(1).trim().replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
        html += `<div class="cert-item">
                  <div class="cert-left">
                    <span class="cert-title">${text}</span>
                  </div>
                </div>`;
      }
    });
    certContainer.innerHTML = html || certLines.join("<br>");
  }
}

function renderEduItem(item) {
  return `<div class="edu-item">
            <div class="edu-header">
              <span class="edu-title">${item.degree}</span>
              <span class="edu-year">${item.year}</span>
            </div>
            <div class="edu-org">${item.org}</div>
            ${item.desc ? `<div class="edu-desc">${item.desc}</div>` : ""}
          </div>`;
}

// =====================================================
// AI CHAT MODULE
// =====================================================

// Conversation history for multi-turn chat
let chatHistory = [];
let chatSystemPrompt = "";
let chatApiConfig = null;
let chatIsSending = false;

async function initializeChat(data, profile, company, role, baseCvText) {
  // Load API config
  const stored = await chrome.storage.local.get(["apiProvider", "apiKey", "apiModel"]);
  const provider = stored.apiProvider || "gemini";
  const apiKey = stored.apiKey;
  const model = stored.apiModel || (provider === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini");

  chatApiConfig = { provider, apiKey, model };

  // Update chat header with context
  document.getElementById("chat-title").textContent = `AI Advisor — ${company}`;
  document.getElementById("chat-subtitle").textContent = `${role} | Score: ${data.score || 'N/A'}/5 | Ask anything`;

  // Build the rich system prompt with full context
  const evalSummary = data.evaluation ? `
EVALUATION RESULTS:
- Role Summary: ${data.evaluation.role_summary || 'N/A'}
- Match Analysis: ${data.evaluation.match_details || 'N/A'}
- Gaps: ${data.evaluation.gaps || 'N/A'}
- Level Strategy: ${data.evaluation.level_strategy || 'N/A'}
- Customization Plan: ${data.evaluation.customization_plan || 'N/A'}
- Interview Plan: ${data.evaluation.interview_plan || 'N/A'}
- Legitimacy: ${data.evaluation.legitimacy_details || 'N/A'}` : '';

  const tailoredSummary = data.tailoredCv ? `
TAILORED CV SUMMARY:
${data.tailoredCv.summary_text || ''}

TAILORED COMPETENCIES:
${(data.tailoredCv.competencies || []).join(', ')}` : '';

  chatSystemPrompt = `You are an expert AI Career Advisor embedded in the Career-Ops job search system. You have full context about the candidate and the specific job they're evaluating.

YOUR KNOWLEDGE BASE FOR THIS SESSION:

CANDIDATE PROFILE:
- Name: ${profile.name}
- Email: ${profile.email || 'N/A'}
- Phone: ${profile.phone || 'N/A'}
- Location: ${profile.location || 'N/A'}
- LinkedIn: ${profile.linkedinDisplay || 'N/A'}
- Portfolio: ${profile.portfolioDisplay || 'N/A'}

TARGET POSITION:
- Company: ${company}
- Role: ${role}
- Score: ${data.score || 'N/A'}/5
- Archetype: ${data.archetype || 'N/A'}
- Legitimacy: ${data.legitimacy || 'N/A'}
- Job URL: ${data.jobUrl || 'N/A'}

JOB DESCRIPTION:
${data.jd || 'Not available'}

CANDIDATE'S BASE CV:
${baseCvText || 'Not available'}
${tailoredSummary}
${evalSummary}

COVER LETTER GENERATED:
${data.coverLetter || 'Not generated'}

INSTRUCTIONS:
- You are the candidate's personal career advisor for THIS specific role.
- You know everything about their CV, the JD, the evaluation, and the tailored output.
- Answer questions about salary negotiation, interview prep, gap mitigation, company research, red flags, and strategy.
- When giving STAR stories, use the candidate's REAL experience from their CV — never fabricate.
- Be direct, specific, and actionable. Avoid generic advice.
- Use markdown formatting (bold, lists, headers) to structure your responses clearly.
- Keep responses focused and practical — this is a working professional who needs real help, not platitudes.`;

  // Initialize conversation history
  chatHistory = [];

  // Show welcome message
  const welcomeMsg = `Welcome! I'm your AI advisor for the **${role}** position at **${company}** (Score: ${data.score || '?'}/5).

I have your full CV, the job description, and the evaluation results loaded. Ask me anything — interview prep, salary negotiation, how to address gaps, or what questions to ask them.`;

  appendChatMessage("system", welcomeMsg);

  // Wire up input and send
  const inputEl = document.getElementById("chat-input");
  const sendBtn = document.getElementById("chat-send-btn");

  // Auto-resize textarea
  inputEl.addEventListener("input", () => {
    inputEl.style.height = "auto";
    inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + "px";
  });

  // Enter to send (Shift+Enter for newline)
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendChatMessage();
    }
  });

  sendBtn.addEventListener("click", sendChatMessage);

  // Suggestion chips
  document.querySelectorAll(".chat-suggestion-chip").forEach(chip => {
    chip.addEventListener("click", () => {
      const prompt = chip.dataset.prompt;
      inputEl.value = prompt;
      inputEl.style.height = "auto";
      inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + "px";
      sendChatMessage();
    });
  });

  // Disable chat if no API key
  if (!apiKey) {
    appendChatMessage("system", "⚠️ No API key configured. Please set your API key in the extension popup (API Config tab) to use the chat.");
    sendBtn.disabled = true;
    inputEl.disabled = true;
    inputEl.placeholder = "API key required — configure in extension popup";
  }
}

async function sendChatMessage() {
  if (chatIsSending) return;

  const inputEl = document.getElementById("chat-input");
  const sendBtn = document.getElementById("chat-send-btn");
  const userText = inputEl.value.trim();

  if (!userText) return;

  // Clear input
  inputEl.value = "";
  inputEl.style.height = "auto";

  // Hide suggestions after first message
  const suggestions = document.getElementById("chat-suggestions");
  if (suggestions) suggestions.style.display = "none";

  // Show user message
  appendChatMessage("user", userText);

  // Add to conversation history
  chatHistory.push({ role: "user", content: userText });

  // Show typing indicator
  chatIsSending = true;
  sendBtn.disabled = true;
  const typingEl = showTypingIndicator();

  try {
    const response = await callChatLLM(chatApiConfig, chatSystemPrompt, chatHistory);

    // Remove typing indicator
    typingEl.remove();

    // Show assistant response
    appendChatMessage("assistant", response);

    // Add to history
    chatHistory.push({ role: "assistant", content: response });

  } catch (err) {
    typingEl.remove();
    appendChatMessage("system", `❌ Error: ${err.message}`);
  } finally {
    chatIsSending = false;
    sendBtn.disabled = false;
    inputEl.focus();
  }
}

function appendChatMessage(role, text) {
  const container = document.getElementById("chat-messages");

  const msgDiv = document.createElement("div");
  msgDiv.className = `chat-msg ${role}`;

  const labelDiv = document.createElement("div");
  labelDiv.className = "chat-msg-label";
  labelDiv.textContent = role === "user" ? "You" : role === "assistant" ? "AI Advisor" : "";

  const bubbleDiv = document.createElement("div");
  bubbleDiv.className = "chat-msg-bubble";

  if (role === "user") {
    bubbleDiv.textContent = text;
  } else {
    // Render markdown for assistant and system messages
    bubbleDiv.innerHTML = renderChatMarkdown(text);
  }

  if (labelDiv.textContent) msgDiv.appendChild(labelDiv);
  msgDiv.appendChild(bubbleDiv);
  container.appendChild(msgDiv);

  // Scroll to bottom
  container.scrollTop = container.scrollHeight;
}

function showTypingIndicator() {
  const container = document.getElementById("chat-messages");

  const msgDiv = document.createElement("div");
  msgDiv.className = "chat-msg assistant";
  msgDiv.id = "typing-msg";

  const labelDiv = document.createElement("div");
  labelDiv.className = "chat-msg-label";
  labelDiv.textContent = "AI Advisor";

  const bubbleDiv = document.createElement("div");
  bubbleDiv.className = "chat-msg-bubble";
  bubbleDiv.innerHTML = `<div class="typing-indicator"><span></span><span></span><span></span></div>`;

  msgDiv.appendChild(labelDiv);
  msgDiv.appendChild(bubbleDiv);
  container.appendChild(msgDiv);
  container.scrollTop = container.scrollHeight;

  return msgDiv;
}

// Lightweight markdown renderer for chat messages
function renderChatMarkdown(text) {
  if (!text) return "";

  // Escape HTML first
  let html = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Code blocks (```...```)
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    return `<pre><code>${code.trim()}</code></pre>`;
  });

  // Inline code
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");

  // Bold
  html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");

  // Italic
  html = html.replace(/\*(.*?)\*/g, "<em>$1</em>");

  // Headers (h3, h4)
  html = html.replace(/^####\s+(.+)$/gm, "<h4>$1</h4>");
  html = html.replace(/^###\s+(.+)$/gm, "<h3>$1</h3>");

  // Blockquotes
  html = html.replace(/^&gt;\s+(.+)$/gm, "<blockquote>$1</blockquote>");

  // Unordered lists — convert consecutive lines starting with - 
  html = html.replace(/(?:^[-•]\s+.+$\n?)+/gm, (match) => {
    const items = match.trim().split("\n").map(line => {
      const content = line.replace(/^[-•]\s+/, "");
      return `<li>${content}</li>`;
    }).join("");
    return `<ul>${items}</ul>`;
  });

  // Ordered lists — convert consecutive numbered lines
  html = html.replace(/(?:^\d+\.\s+.+$\n?)+/gm, (match) => {
    const items = match.trim().split("\n").map(line => {
      const content = line.replace(/^\d+\.\s+/, "");
      return `<li>${content}</li>`;
    }).join("");
    return `<ol>${items}</ol>`;
  });

  // Paragraphs — split by double newlines
  html = html
    .split(/\n\n+/)
    .map(block => {
      block = block.trim();
      if (!block) return "";
      // Don't wrap blocks that are already HTML elements
      if (block.startsWith("<h") || block.startsWith("<ul") || block.startsWith("<ol") ||
        block.startsWith("<pre") || block.startsWith("<blockquote")) {
        return block;
      }
      // Replace single newlines within a paragraph with <br>
      return `<p>${block.replace(/\n/g, "<br>")}</p>`;
    })
    .join("");

  return html;
}

// Chat LLM API call (multi-turn conversation)
async function callChatLLM(config, systemPrompt, history) {
  const { provider, apiKey, model } = config;

  if (!apiKey) {
    throw new Error("API key not configured. Set it in the extension popup.");
  }

  let responseText = "";

  if (provider === "gemini") {
    // Gemini uses a flat "contents" array with alternating user/model roles
    const contents = [];

    // Add system instruction as first user turn context
    contents.push({
      role: "user",
      parts: [{ text: systemPrompt + "\n\nPlease acknowledge you have this context and are ready to help." }]
    });
    contents.push({
      role: "model",
      parts: [{ text: "I have your full profile, CV, the job description, evaluation results, and tailored output loaded. I'm ready to help with anything about this role — interview prep, salary, gaps, strategy, or any questions you have. What would you like to discuss?" }]
    });

    // Add conversation history
    history.forEach(msg => {
      contents.push({
        role: msg.role === "user" ? "user" : "model",
        parts: [{ text: msg.content }]
      });
    });

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: contents,
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 2048
        }
      })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error?.message || `Gemini API returned status ${res.status}`);
    }

    const json = await res.json();
    responseText = json.candidates?.[0]?.content?.parts?.[0]?.text || "No response generated.";

  } else {
    // OpenAI
    const messages = [
      { role: "system", content: systemPrompt }
    ];

    history.forEach(msg => {
      messages.push({ role: msg.role, content: msg.content });
    });

    const url = "https://api.openai.com/v1/chat/completions";
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: messages,
        temperature: 0.7,
        max_tokens: 2048
      })
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error?.message || `OpenAI API returned status ${res.status}`);
    }

    const json = await res.json();
    responseText = json.choices?.[0]?.message?.content || "No response generated.";
  }

  return responseText;
}
