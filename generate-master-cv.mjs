#!/usr/bin/env node

/**
 * generate-master-cv.mjs — Compile the canonical cv.md and config/profile.yml into generic HTML and LaTeX CVs, and compile to PDF.
 */

import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import yaml from 'js-yaml';

// Load .env
try {
  const { config } = await import('dotenv');
  config();
} catch {
  // dotenv is optional
}

const ROOT = dirname(fileURLToPath(import.meta.url));

const PATHS = {
  cv: join(ROOT, 'cv.md'),
  profileYml: join(ROOT, 'config/profile.yml'),
  htmlTemplate: join(ROOT, 'templates/cv-template.html'),
  texTemplate: join(ROOT, 'templates/cv-template.tex'),
  outputDir: join(ROOT, 'output'),
  tmpDir: join(ROOT, 'tmp'),
};

// Check prerequisites
if (!existsSync(PATHS.cv)) {
  console.error(`❌ cv.md not found at ${PATHS.cv}`);
  process.exit(1);
}
if (!existsSync(PATHS.profileYml)) {
  console.error(`❌ config/profile.yml not found at ${PATHS.profileYml}`);
  process.exit(1);
}

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  console.error('❌ OPENAI_API_KEY not found in environment or .env file.');
  process.exit(1);
}

const modelName = process.env.OPENAI_MODEL || 'gpt-4o-mini';

console.log('📖 Reading source files...');
const cvMd = readFileSync(PATHS.cv, 'utf-8');
const profileRaw = readFileSync(PATHS.profileYml, 'utf-8');
const profile = yaml.load(profileRaw);
const htmlTemplate = readFileSync(PATHS.htmlTemplate, 'utf-8');
const texTemplate = readFileSync(PATHS.texTemplate, 'utf-8');

console.log(`🤖 Requesting structured compilation from OpenAI (${modelName})...`);

const systemPrompt = `You are an expert CV compiler. Your job is to parse the candidate's markdown resume and profile configuration, and convert the sections into highly polished, clean HTML and LaTeX code snippets to fill the templates.

Return a JSON object matching this structure:
{
  "html": {
    "LANG": "en",
    "PAGE_WIDTH": "210mm",
    "NAME": "Candidate Full Name",
    "PHONE": "Phone number",
    "EMAIL": "Email",
    "LINKEDIN_URL": "Full LinkedIn URL",
    "LINKEDIN_DISPLAY": "LinkedIn display text (no https://)",
    "PORTFOLIO_URL": "Full Portfolio URL",
    "PORTFOLIO_DISPLAY": "Portfolio display text (no https://)",
    "LOCATION": "Location (City, State, Country)",
    "SECTION_SUMMARY": "Professional Summary",
    "SUMMARY_TEXT": "Clean HTML/text of summary from cv.md",
    "SECTION_COMPETENCIES": "Core Competencies",
    "COMPETENCIES": "HTML string containing the competencies from the Core Competencies section in cv.md. Render each competency as a tag like <span class=\\"competency-tag\\">Competency</span>, and separate consecutive tags with the pipe character ' | ' (outside the span tags) to prevent ATS run-on parsing issues, e.g. <span class=\\"competency-tag\\">Full-Stack Development</span> | <span class=\\"competency-tag\\">SaaS Architecture</span> | ...",
    "SECTION_EXPERIENCE": "Work Experience",
    "EXPERIENCE": "HTML string of all work experience from cv.md. Each role must use:
      <div class=\\"job\\">
        <div class=\\"job-header\\">
          <span class=\\"job-company\\">Company Name</span>
          <span class=\\"job-period\\">Date Range</span>
        </div>
        <div class=\\"job-role\\">Role Title <span class=\\"job-location\\">| Location</span></div>
        <ul>
          <li>Bullet point</li>
          ...
        </ul>
      </div>",
    "SECTION_PROJECTS": "Key Projects",
    "PROJECTS": "HTML string of all projects. Each project must use:
      <div class=\\"project\\">
        <span class=\\"project-title\\">Project Title</span>
        <span class=\\"project-badge\\">Tech Stack badge</span>
        <div class=\\"project-desc\\">Project description bullet point</div>
      </div>",
    "SECTION_EDUCATION": "Education",
    "EDUCATION": "HTML string of all education items. Format:
      <div class=\\"edu-item\\">
        <div class=\\"edu-header\\">
          <span class=\\"edu-title\\">Degree / Study</span>
          <span class=\\"edu-year\\">Institution and Date</span>
        </div>
      </div>",
    "SECTION_CERTIFICATIONS": "",
    "CERTIFICATIONS": "",
    "SECTION_SKILLS": "Technical Skills",
    "SKILLS": "HTML string of technical skills grid matching the classes in templates/cv-template.html. Use:
      <div class=\\"skills-grid\\">
        <div class=\\"skill-item\\"><span class=\\"skill-category\\">Category:</span> items</div>
        ...
      </div>"
  },
  "latex": {
    "NAME": "CANDIDATE FULL NAME (Uppercase)",
    "CONTACT_LINE": "Phone \\\\textbullet\\\\ Location \\\\textbullet\\\\ Email",
    "EMAIL_URL": "raw email for mailto:",
    "EMAIL_DISPLAY": "escaped email for display",
    "LINKEDIN_URL": "full LinkedIn URL with https://",
    "LINKEDIN_DISPLAY": "LinkedIn display text",
    "PORTFOLIO_URL": "full Portfolio URL with https://",
    "PORTFOLIO_DISPLAY": "Portfolio display text",
    "GITHUB_URL": "full GitHub URL with https://",
    "GITHUB_DISPLAY": "GitHub display text",
    "EDUCATION": "LaTeX code for education using \\\\resumeSubheading",
    "EXPERIENCE": "LaTeX code for work experience using \\\\resumeSubheading, \\\\resumeItemListStart, \\\\resumeItem, \\\\resumeItemListEnd",
    "PROJECTS": "LaTeX code for projects using \\\\resumeProjectHeading, \\\\resumeItemListStart, \\\\resumeItem, \\\\resumeItemListEnd",
    "SKILLS": "LaTeX code for skills list, e.g. \\\\textbf{Category}{: items} \\\\\\\\"
  }
}

Guidelines:
1. In the HTML and LaTeX code, make sure to preserve all refined experience bullet points and descriptions exactly as written in cv.md. Do not omit any bullets or shorten them unless necessary for layout.
2. For LaTeX, all text content must be escaped (e.g., & -> \\&, % -> \\%, _ -> \\_, # -> \\#, $ -> \\$, etc.) EXCEPT LaTeX commands themselves. Keep URLs inside first argument of \\href raw (no escaping of URLs).
3. Do not include markdown code block syntax (like \`\`\`html) inside the JSON string values.
4. Keep the HTML clean, semantic, and matching the style design of templates/cv-template.html.`;

const userPrompt = `CANDIDATE PROFILE:
${JSON.stringify(profile.candidate, null, 2)}

CANONICAL CV IN MARKDOWN:
${cvMd}`;

let responseData;
try {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: modelName,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
    }),
  });

  const responseJson = await response.json();
  if (!response.ok) {
    throw new Error(responseJson.error?.message || `HTTP error! status: ${response.status}`);
  }

  responseData = JSON.parse(responseJson.choices[0].message.content);
  console.log('✅ Structure received from OpenAI.');
} catch (err) {
  console.warn(`⚠️ OpenAI API error: ${err.message}`);
  console.log('💡 Falling back to offline CV compiler...');
  responseData = compileCvLocally(cvMd, profile);
  console.log('✅ Compiled structure offline successfully.');
}

// Helper to escape LaTeX special characters
function escapeLatex(str) {
  if (typeof str !== 'string') return str;
  let escaped = str;
  
  // Replace & that is not already escaped (\&) and is not part of HTML entities (&amp;)
  escaped = escaped.replace(/(?<!\\)&(?!amp;)/g, '\\&');
  
  // Replace %, $, # that are not already escaped
  escaped = escaped.replace(/(?<!\\)%/g, '\\%');
  escaped = escaped.replace(/(?<!\\)\$/g, '\\$');
  escaped = escaped.replace(/(?<!\\)#/g, '\\#');

  // Protect URLs inside \href by temporarily replacing them
  const hrefs = [];
  escaped = escaped.replace(/\\href\{([^{}]+)\}(?:\{([^{}]+)\})?/g, (match, url, text) => {
    // If no display text, it's just \href{url} or malformed
    if (!text) {
      hrefs.push(`\\href{${url}}`);
      return `___HREF_PLACEHOLDER_${hrefs.length - 1}___`;
    }
    const escapedText = text.replace(/(?<!\\)_/g, '\\_')
                            .replace(/(?<!\\)&/g, '\\&')
                            .replace(/(?<!\\)%/g, '\\%')
                            .replace(/(?<!\\)#/g, '\\#')
                            .replace(/(?<!\\)\$/g, '\\$');
    hrefs.push(`\\href{${url}}{${escapedText}}`);
    return `___HREF_PLACEHOLDER_${hrefs.length - 1}___`;
  });

  // Escape underscores in the remaining text
  escaped = escaped.replace(/(?<!\\)_/g, '\\_');

  // Restore the protected \href blocks
  escaped = escaped.replace(/___HREF_PLACEHOLDER_(\d+)___/g, (match, index) => {
    return hrefs[parseInt(index)];
  });

  // Clean up duplicate backslashes before special characters
  escaped = escaped.replace(/\\\\&/g, '\\&');
  escaped = escaped.replace(/\\\\_/g, '\\_');
  escaped = escaped.replace(/\\\\%/g, '\\%');
  escaped = escaped.replace(/\\\\#/g, '\\#');
  escaped = escaped.replace(/\\\\\\$/g, '\\$');

  return escaped;
}

// Escape all LaTeX values
for (const key of Object.keys(responseData.latex)) {
  responseData.latex[key] = escapeLatex(responseData.latex[key]);
}

// Create output and tmp directories
if (!existsSync(PATHS.outputDir)) mkdirSync(PATHS.outputDir, { recursive: true });
if (!existsSync(PATHS.tmpDir)) mkdirSync(PATHS.tmpDir, { recursive: true });

// Compile HTML CV
console.log('🔧 Compiling HTML CV...');
let compiledHtml = htmlTemplate;
for (const [key, val] of Object.entries(responseData.html)) {
  compiledHtml = compiledHtml.replaceAll(`{{${key}}}`, val);
}

// Clean up optional PHOTO placeholder if not provided
compiledHtml = compiledHtml.replace(/{{PHOTO}}\n?/g, '');

// Remove empty sections like certifications if empty
if (!responseData.html.CERTIFICATIONS) {
  compiledHtml = compiledHtml.replace(/<!-- CERTIFICATIONS -->[\s\S]*?<\/div>\s*<\/div>/g, '');
}

// Remove empty sections like projects if empty
if (!responseData.html.PROJECTS || responseData.html.PROJECTS.trim() === '') {
  compiledHtml = compiledHtml.replace(/<!-- PROJECTS -->[\s\S]*?<\/div>\s*<\/div>/g, '');
}

const htmlOutPath = join(PATHS.outputDir, 'cv-kaushal-shah-generic.html');
writeFileSync(htmlOutPath, compiledHtml, 'utf-8');
console.log(`💾 Saved HTML CV to: ${htmlOutPath}`);

// Compile LaTeX CV
console.log('🔧 Compiling LaTeX CV...');
let compiledTex = texTemplate;
for (const [key, val] of Object.entries(responseData.latex)) {
  compiledTex = compiledTex.replaceAll(`{{${key}}}`, val);
}

// Remove empty sections like projects if empty in LaTeX
if (!responseData.latex.PROJECTS || responseData.latex.PROJECTS.trim() === '') {
  compiledTex = compiledTex.replace(/%%%%%%%%%%%%%%%%%%%%%%%%%%%%  PROJECTS  %%%%%%%%%%%%%%%%%%%%%%%%%%%%[\s\S]*?\\resumeSubHeadingListEnd/g, '');
}

// Clean up LLM-generated backslash escape mistakes in LaTeX
compiledTex = compiledTex.replace(/\\(text|ext)?backslash\\%/g, '\\%')
                         .replace(/\\(text|ext)?backslash\\#/g, '\\#')
                         .replace(/\\(text|ext)?backslash\\_/g, '\\_')
                         .replace(/\\(text|ext)?backslash\\&/g, '\\&')
                         .replace(/\\(text|ext)?backslash\\\$/g, '\\$');

const texOutPath = join(PATHS.outputDir, 'cv-kaushal-shah-generic.tex');
writeFileSync(texOutPath, compiledTex, 'utf-8');
console.log(`💾 Saved LaTeX CV to: ${texOutPath}`);

// Compile HTML to PDF via Playwright
console.log('🖨️ Compiling HTML to PDF...');
const pdfOutPath = join(PATHS.outputDir, 'cv-kaushal-shah-generic.pdf');
try {
  execFileSync('node', ['generate-pdf.mjs', htmlOutPath, pdfOutPath], { stdio: 'inherit' });
  console.log(`💾 Saved HTML-based PDF CV to: ${pdfOutPath}`);
} catch (err) {
  console.error(`❌ Failed to compile HTML to PDF: ${err.message}`);
}

// Compile LaTeX to PDF via tectonic or pdflatex
console.log('🖨️ Compiling LaTeX to PDF...');
const latexPdfOutPath = join(PATHS.outputDir, 'cv-kaushal-shah-generic-latex.pdf');
try {
  execFileSync('node', ['generate-latex.mjs', texOutPath, latexPdfOutPath], { stdio: 'inherit' });
  console.log(`💾 Saved LaTeX-based PDF CV to: ${latexPdfOutPath}`);
} catch (err) {
  console.log('ℹ️ LaTeX compilation failed (usually means tectonic/pdflatex is not installed on PATH). The .tex source file is still generated and ready for Overleaf!');
}

console.log('🎉 Generic CV compilation complete!');

function compileCvLocally(cvMd, profile) {
  const candidate = profile.candidate || {};
  const name = candidate.name || "Kaushal Shah";
  const phone = candidate.phone || "+91 99744 42525";
  const email = candidate.email || "kaushalshah750@gmail.com";
  const linkedinUrl = candidate.linkedin || "https://linkedin.com/in/mrkaushalshah";
  const linkedinDisplay = linkedinUrl.replace(/^https?:\/\//, '');
  const portfolioUrl = candidate.portfolio || "https://mrkaushalshah.com";
  const portfolioDisplay = portfolioUrl.replace(/^https?:\/\//, '');
  const location = candidate.location || "Pune, Maharashtra, India";
  
  // Summary
  const summaryMatch = cvMd.match(/## Professional Summary\s*\n\n([\s\S]*?)(?=\n\n---|\n\n##)/);
  const summaryText = summaryMatch ? `<p>${summaryMatch[1].trim()}</p>` : "";
  
  // Competencies
  const competenciesMatch = cvMd.match(/## Core Competencies\s*\n\n([\s\S]*?)(?=\n\n---|\n\n##)/);
  let htmlCompetencies = "";
  if (competenciesMatch) {
    const items = competenciesMatch[1].split('|').map(s => s.trim()).filter(Boolean);
    htmlCompetencies = items.map(item => `<span class="competency-tag">${item}</span>`).join(' | ');
  }
  
  // Work Experience HTML & LaTeX
  const expMatch = cvMd.match(/## Work Experience\s*\n\n([\s\S]*?)(?=\n\n---|\n\n##\s)/);
  let htmlExperience = "";
  let latexExperience = "";
  
  if (expMatch) {
    const content = expMatch[1];
    const jobs = [];
    const jobBlocks = content.split(/\n### /);
    
    for (let block of jobBlocks) {
      block = block.trim();
      if (!block) continue;
      
      const lines = block.split('\n');
      const headerLine = lines[0].trim();
      const cleanHeader = headerLine.replace(/^###\s*/, '');
      const parts = cleanHeader.split('|').map(s => s.trim());
      const role = parts[0] || "";
      const company = parts[1] || "";
      
      let dateRange = "";
      let jobLoc = "";
      if (lines[1]) {
        const detailsLine = lines[1].trim();
        const detailsMatch = detailsLine.match(/\*\*(.*?)\*\*\s*(?:·|·)\s*(.*)/);
        if (detailsMatch) {
          dateRange = detailsMatch[1].trim();
          jobLoc = detailsMatch[2].trim();
        } else {
          dateRange = detailsLine.replace(/\*\*/g, '').trim();
        }
      }
      
      const bullets = [];
      for (let i = 2; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.startsWith('-')) {
          bullets.push(line.substring(1).trim());
        }
      }
      
      jobs.push({ role, company, dateRange, location: jobLoc, bullets });
    }
    
    // Build HTML
    for (const job of jobs) {
      htmlExperience += `    <div class="job">\n`;
      htmlExperience += `        <div class="job-header">\n`;
      htmlExperience += `          <span class="job-company">${job.company}</span>\n`;
      htmlExperience += `          <span class="job-period">${job.dateRange}</span>\n`;
      htmlExperience += `        </div>\n`;
      htmlExperience += `        <div class="job-role">${job.role} <span class="job-location">| ${job.location}</span></div>\n`;
      htmlExperience += `        <ul>\n`;
      for (const bullet of job.bullets) {
        const cleanBullet = bullet.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                                  .replace(/&/g, '&amp;')
                                  .replace(/</g, '&lt;')
                                  .replace(/>/g, '&gt;');
        // Restore strong tags
        const finalBullet = cleanBullet.replace(/&lt;strong&gt;(.*?)&lt;\/strong&gt;/g, '<strong>$1</strong>');
        htmlExperience += `          <li>${finalBullet}</li>\n`;
      }
      htmlExperience += `        </ul>\n`;
      htmlExperience += `      </div>\n`;
    }
    
    // Build LaTeX
    for (const job of jobs) {
      const escapedCompany = escapeLatex(job.company);
      const escapedRole = escapeLatex(job.role);
      const escapedLocation = escapeLatex(job.location);
      const escapedDateRange = escapeLatex(job.dateRange).replace(/–|—/g, '--');
      
      latexExperience += `  \\resumeSubheading{${escapedRole}}{${escapedCompany}}{${escapedDateRange}}{${escapedLocation}}\n`;
      latexExperience += `  \\resumeItemListStart\n`;
      for (const bullet of job.bullets) {
        let cleanBullet = bullet.replace(/\*\*(.*?)\*\*/g, '\\textbf{$1}');
        cleanBullet = escapeLatex(cleanBullet);
        latexExperience += `    \\resumeItem{${cleanBullet}}\n`;
      }
      latexExperience += `  \\resumeItemListEnd\n\n`;
    }
  }
  
  // Education HTML & LaTeX
  const eduMatch = cvMd.match(/## Education\s*\n\n([\s\S]*?)(?=\n\n---|\n\n##|$)/);
  let htmlEducation = "";
  let latexEducation = "";
  if (eduMatch) {
    const line = eduMatch[1].trim();
    const parts = line.split(',').map(s => s.trim());
    let degree = parts[0] || "";
    let rest = parts.slice(1).join(', ');
    
    const yearMatch = rest.match(/(.*?)\s*(?:—|--|-)\s*(\d{4})/);
    let institution = rest;
    let year = "";
    if (yearMatch) {
      institution = yearMatch[1].trim();
      year = yearMatch[2].trim();
    }
    
    htmlEducation = `      <div class="edu-item">
        <div class="edu-header">
          <span class="edu-title">${degree}</span>
          <span class="edu-year">${institution} — ${year}</span>
        </div>
      </div>`;
      
    const escapedDegree = escapeLatex(degree);
    const escapedInstitution = escapeLatex(institution);
    const escapedYear = escapeLatex(year);
    latexEducation = `  \\resumeSubheading{${escapedDegree}}{${escapedInstitution}}{${escapedYear}}{}`;
  }
  
  // Skills HTML & LaTeX
  const skillsMatch = cvMd.match(/## Technical Skills\s*\n\n([\s\S]*?)$/);
  let htmlSkills = "";
  let latexSkills = "";
  if (skillsMatch) {
    const lines = skillsMatch[1].split('\n');
    const skills = [];
    for (const line of lines) {
      const cleanLine = line.trim();
      if (!cleanLine.startsWith('|')) continue;
      if (cleanLine.includes('Category |') || cleanLine.includes('---|')) continue;
      
      const parts = cleanLine.split('|').map(s => s.trim()).filter(Boolean);
      if (parts.length >= 2) {
        const category = parts[0].replace(/\*\*/g, '').replace(/:$/, '').trim();
        const items = parts[1].trim();
        skills.push({ category, items });
      }
    }
    
    htmlSkills = `      <div class="skills-grid">\n`;
    for (const skill of skills) {
      htmlSkills += `        <div class="skill-item"><span class="skill-category">${skill.category}:</span> ${skill.items}</div>\n`;
    }
    htmlSkills += `      </div>`;
    
    for (const skill of skills) {
      const escapedCategory = escapeLatex(skill.category);
      const escapedItems = escapeLatex(skill.items);
      latexSkills += `  \\textbf{${escapedCategory}}{: ${escapedItems}} \\\\\n`;
    }
    latexSkills = latexSkills.trim().replace(/\\\\$/, '');
  }

  // LaTeX Contact line
  const escapedName = escapeLatex(name).toUpperCase();
  const escapedPhone = escapeLatex(phone);
  const escapedEmail = escapeLatex(email);
  const escapedLocation = escapeLatex(location);
  const contactLine = `${escapedPhone} \\\\textbullet\\\\ ${escapedLocation} \\\\textbullet\\\\ ${escapedEmail}`;

  return {
    html: {
      LANG: "en",
      PAGE_WIDTH: "210mm",
      NAME: name,
      PHONE: phone,
      EMAIL: email,
      LINKEDIN_URL: linkedinUrl,
      LINKEDIN_DISPLAY: linkedinDisplay,
      PORTFOLIO_URL: portfolioUrl,
      PORTFOLIO_DISPLAY: portfolioDisplay,
      LOCATION: location,
      SECTION_SUMMARY: "Professional Summary",
      SUMMARY_TEXT: summaryText,
      SECTION_COMPETENCIES: "Core Competencies",
      COMPETENCIES: htmlCompetencies,
      SECTION_EXPERIENCE: "Work Experience",
      EXPERIENCE: htmlExperience,
      SECTION_PROJECTS: "Key Projects",
      PROJECTS: "",
      SECTION_EDUCATION: "Education",
      EDUCATION: htmlEducation,
      SECTION_CERTIFICATIONS: "",
      CERTIFICATIONS: "",
      SECTION_SKILLS: "Technical Skills",
      SKILLS: htmlSkills
    },
    latex: {
      NAME: escapedName,
      CONTACT_LINE: contactLine,
      EMAIL_URL: email,
      EMAIL_DISPLAY: escapedEmail,
      LINKEDIN_URL: linkedinUrl,
      LINKEDIN_DISPLAY: linkedinDisplay,
      PORTFOLIO_URL: portfolioUrl,
      PORTFOLIO_DISPLAY: portfolioDisplay,
      GITHUB_URL: "https://github.com/mrkaushalshah",
      GITHUB_DISPLAY: "github.com/mrkaushalshah",
      EDUCATION: latexEducation,
      EXPERIENCE: latexExperience,
      PROJECTS: "",
      SKILLS: latexSkills
    }
  };
}
