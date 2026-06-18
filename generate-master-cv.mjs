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
    "COMPETENCIES": "HTML string containing competency tags like <span class=\\"competency-tag\\">Skill</span> for the top 8 skills",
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
} catch (err) {
  console.error('❌ OpenAI API error:', err.message);
  process.exit(1);
}

console.log('✅ Structure received from OpenAI.');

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

// Remove empty sections like certifications if empty
if (!responseData.html.CERTIFICATIONS) {
  compiledHtml = compiledHtml.replace(/<!-- CERTIFICATIONS -->[\s\S]*?<\/div>\s*<\/div>/g, '');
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
