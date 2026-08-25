#!/usr/bin/env node

/**
 * generate-tailored-cv.mjs — Tailor candidate's resume for a specific job using OpenAI and compile to PDF
 *
 * Usage:
 *   node generate-tailored-cv.mjs --jd-file <path_to_jd_txt> --company <company> --role <role> --date <YYYY-MM-DD> --report-id <###> [--format=letter|a4]
 */

import { readFileSync, existsSync, writeFileSync, mkdirSync, readdirSync } from 'fs';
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
  profileMd: join(ROOT, 'modes/_profile.md'),
  htmlTemplate: join(ROOT, 'templates/cv-template.html'),
  outputDir: join(ROOT, 'output'),
  tmpDir: join(ROOT, 'tmp'),
  reportsDir: join(ROOT, 'reports'),
  tracker: join(ROOT, 'data/applications.md'),
};

// Parse CLI Args
const args = process.argv.slice(2);
let jdFile = '';
let company = '';
let role = '';
let date = new Date().toISOString().split('T')[0];
let reportId = '';
let format = 'a4';

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--jd-file' && args[i + 1]) {
    jdFile = args[++i];
  } else if (args[i] === '--company' && args[i + 1]) {
    company = args[++i];
  } else if (args[i] === '--role' && args[i + 1]) {
    role = args[++i];
  } else if (args[i] === '--date' && args[i + 1]) {
    date = args[++i];
  } else if (args[i] === '--report-id' && args[i + 1]) {
    reportId = args[++i];
  } else if (args[i].startsWith('--format=')) {
    format = args[i].split('=')[1].toLowerCase();
  }
}

if (!jdFile || !company || !role) {
  console.error('❌ Missing required parameters: --jd-file, --company, --role');
  console.log('Usage: node generate-tailored-cv.mjs --jd-file <path> --company <company> --role <role> [--date <date>] [--report-id <id>] [--format=letter|a4]');
  process.exit(1);
}

if (!existsSync(jdFile)) {
  console.error(`❌ Job description file not found at: ${jdFile}`);
  process.exit(1);
}

if (!existsSync(PATHS.cv)) {
  console.error(`❌ cv.md not found at ${PATHS.cv}`);
  process.exit(1);
}

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  console.error('❌ OPENAI_API_KEY not found in environment or .env file.');
  process.exit(1);
}

const modelName = process.env.OPENAI_MODEL || 'gpt-4o-mini';

console.log('📖 Reading files...');
const cvMd = readFileSync(PATHS.cv, 'utf-8');
const jdText = readFileSync(jdFile, 'utf-8');
const profileRaw = readFileSync(PATHS.profileYml, 'utf-8');
const profile = yaml.load(profileRaw);
const profileMd = readFileSync(PATHS.profileMd, 'utf-8');
const htmlTemplate = readFileSync(PATHS.htmlTemplate, 'utf-8');

const companySlug = company.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unknown';

console.log(`🤖 Requesting tailored compilation from OpenAI (${modelName})...`);

const systemPrompt = `You are career-ops, an expert CV compiler. Your task is to customize the candidate's CV for a specific Job Description (JD).
Follow these guidelines carefully to produce the tailored HTML resume:

1. **Extract 15-20 keywords** from the provided Job Description.
2. **Rewrite the Professional Summary**:
   - Keep it to 3-4 lines (keyword-dense).
   - Inject the exit narrative bridge from the profile and targets:
     "After 4.5+ years delivering 8+ production projects across LegalTech, FinTech, and SaaS for enterprise clients, Kaushal transitioned to a Lead Full-Stack Developer role at Sparqal Systems to build AI automation products and web solutions. Now seeking a senior-level role at a forward-thinking company where he can combine full-stack velocity with strong product sense to ship high-impact features fast."
   - **CRITICAL MANDATORY RULE**: NEVER mention founding, being a founder, or business ownership regarding Sparqal Systems (or any other experience). Frame all Sparqal experience as Senior/Lead Full-Stack Developer or Senior Consultant.
3. **Core Competencies**:
   - Build a competency grid of 6-8 keyword phrases matching the JD requirements.
4. **Work Experience**:
   - Keep the companies and roles exactly as in cv.md.
   - Reorder experience bullet points under each job to put the most relevant ones to the JD at the top.
   - Inject JD keywords naturally into existing achievements where appropriate. **NEVER invent experiences or metrics.**
5. **Key Projects**:
   - Select and format the top 3 most relevant projects from cv.md for this role.
6. **Technical Skills**:
   - Include categorized technical skills matching those in cv.md, but highlighted/ordered based on JD relevance.

Return a JSON object matching this structure:
{
  "html": {
    "LANG": "en",
    "PAGE_WIDTH": "${format === 'letter' ? '8.5in' : '210mm'}",
    "NAME": "Kaushal Shah",
    "PHONE": "+91 99744 42525",
    "EMAIL": "kaushalshah750@gmail.com",
    "LINKEDIN_URL": "https://linkedin.com/in/mrkaushalshah",
    "LINKEDIN_DISPLAY": "linkedin.com/in/mrkaushalshah",
    "PORTFOLIO_URL": "https://mrkaushalshah.com",
    "PORTFOLIO_DISPLAY": "mrkaushalshah.com",
    "LOCATION": "Pune, India",
    "SECTION_SUMMARY": "Professional Summary",
    "SUMMARY_TEXT": "HTML string of the customized summary",
    "SECTION_COMPETENCIES": "Core Competencies",
    "COMPETENCIES": "HTML string containing 6-8 competency tags like <span class=\\"competency-tag\\">Skill</span>",
    "SECTION_EXPERIENCE": "Work Experience",
    "EXPERIENCE": "HTML string of all work experience. Format:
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
    "PROJECTS": "HTML string of selected projects. Format:
      <div class=\\"project\\">
        <span class=\\"project-title\\">Project Title</span>
        <span class=\\"project-badge\\">Tech Stack</span>
        <div class=\\"project-desc\\">Project description</div>
      </div>",
    "SECTION_EDUCATION": "Education",
    "EDUCATION": "HTML string of education. Format:
      <div class=\\"edu-item\\">
        <div class=\\"edu-header\\">
          <span class=\\"edu-title\\">Degree / Study</span>
          <span class=\\"edu-year\\">Institution and Date</span>
        </div>
      </div>",
    "SECTION_CERTIFICATIONS": "Certifications",
    "CERTIFICATIONS": "",
    "SECTION_SKILLS": "Technical Skills",
    "SKILLS": "HTML string of technical skills. Format:
      <div class=\\"skills-grid\\">
        <div class=\\"skill-item\\"><span class=\\"skill-category\\">Category:</span> items</div>
        ...
      </div>"
  },
  "metadata": {
    "keywords_extracted": ["kw1", "kw2", ...],
    "keyword_coverage_percent": 85,
    "archetype_detected": "Detected Archetype"
  }
}

Guidelines:
- Do not include markdown code blocks inside JSON fields.
- Make sure that HTML is valid, matches cv-template.html styling, and preserves all authentic experiences.
- All exit stories and summaries MUST comply with the **CRITICAL MANDATORY RULE**: NEVER mention founding, being a founder, or business ownership.
`;

const userPrompt = `CANDIDATE CANONICAL CV:
${cvMd}

CANDIDATE PROFILE YML:
${JSON.stringify(profile.candidate, null, 2)}

USER NARRATIVE & TARGETS:
${profileMd}

JOB DESCRIPTION TO TAILOR FOR:
Company: ${company}
Role: ${role}

JD TEXT:
${jdText}
`;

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

console.log('✅ Customization received from OpenAI.');

// Create directories
if (!existsSync(PATHS.outputDir)) mkdirSync(PATHS.outputDir, { recursive: true });
if (!existsSync(PATHS.tmpDir)) mkdirSync(PATHS.tmpDir, { recursive: true });

// Compile HTML CV
console.log('🔧 Compiling tailored HTML CV...');
let compiledHtml = htmlTemplate;
for (const [key, val] of Object.entries(responseData.html)) {
  compiledHtml = compiledHtml.replaceAll(`{{${key}}}`, val);
}

// Remove empty sections like certifications if empty
if (!responseData.html.CERTIFICATIONS) {
  compiledHtml = compiledHtml.replace(/<!-- CERTIFICATIONS -->[\s\S]*?<\/div>\s*<\/div>/g, '');
}

const htmlOutPath = join(PATHS.tmpDir, `cv-kaushal-shah-${companySlug}.html`);
writeFileSync(htmlOutPath, compiledHtml, 'utf-8');
console.log(`💾 Saved HTML to: ${htmlOutPath}`);

// Compile HTML to PDF via Playwright
console.log('🖨️ Compiling HTML to PDF...');
const pdfFilename = `cv-kaushal-shah-${companySlug}-${date}.pdf`;
const pdfOutPath = join(PATHS.outputDir, pdfFilename);

try {
  execFileSync('node', ['generate-pdf.mjs', htmlOutPath, pdfOutPath, `--format=${format}`], { stdio: 'inherit' });
  console.log(`💾 Saved PDF CV to: ${pdfOutPath}`);
} catch (err) {
  console.error(`❌ Failed to compile HTML to PDF: ${err.message}`);
  process.exit(1);
}

// Post-generation updates: Update report & tracker
console.log('🔄 Updating report files and tracker...');

// Find report file
let reportFilePattern = `${companySlug}-${date}.md`;
if (reportId) {
  reportFilePattern = `${reportId.padStart(3, '0')}-${companySlug}-${date}.md`;
}

let reportFileName = '';
if (existsSync(PATHS.reportsDir)) {
  const files = readdirSync(PATHS.reportsDir);
  const found = files.find(f => f.endsWith(reportFilePattern) || (reportId && f.startsWith(`${reportId.padStart(3, '0')}-`)));
  if (found) {
    reportFileName = found;
  }
}

if (reportFileName) {
  const reportPath = join(PATHS.reportsDir, reportFileName);
  let reportContent = readFileSync(reportPath, 'utf-8');
  // Update PDF line
  reportContent = reportContent.replace(/\*\*PDF:\*\* pending/i, `**PDF:** output/${pdfFilename}`);
  writeFileSync(reportPath, reportContent, 'utf-8');
  console.log(`📝 Updated report: reports/${reportFileName}`);
} else {
  console.warn(`⚠️ Could not find report file matching: ${reportFilePattern}`);
}

// Update tracker applications.md
if (existsSync(PATHS.tracker)) {
  let trackerContent = readFileSync(PATHS.tracker, 'utf-8');
  const lines = trackerContent.split('\n');
  let updated = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Check if line contains the report ID or company & role
    const matchesId = reportId && new RegExp(`^\\|\\s*${parseInt(reportId, 10)}\\s*\\|`).test(line);
    const matchesCompanyRole = line.includes(company) && line.includes(role);

    if (matchesId || (!reportId && matchesCompanyRole)) {
      // Replace status block PDF ❌ with ✅ and append notes if needed
      let newline = line;
      // Replace PDF column from ❌ to ✅
      newline = newline.replace(/\|\s*❌\s*\|/, '| ✅ |');
      // Update note column if "OpenAI evaluation" is present
      if (newline.includes('OpenAI evaluation') && !newline.includes('tailored CV PDF generated')) {
        newline = newline.replace('OpenAI evaluation', 'OpenAI evaluation; tailored CV PDF generated');
      }
      lines[i] = newline;
      updated = true;
      console.log(`📊 Updated applications.md tracker entry.`);
      break;
    }
  }

  if (updated) {
    writeFileSync(PATHS.tracker, lines.join('\n'), 'utf-8');
  } else {
    console.warn(`⚠️ Could not find entry for job in applications.md.`);
  }
}

console.log('\n--- TAILORED PDF GENERATION SUMMARY ---');
console.log(`Company: ${company}`);
console.log(`Role: ${role}`);
console.log(`PDF Path: output/${pdfFilename}`);
console.log(`Archetype Detected: ${responseData.metadata.archetype_detected}`);
console.log(`Keywords Extracted: ${responseData.metadata.keywords_extracted.join(', ')}`);
console.log(`Keyword Coverage: ${responseData.metadata.keyword_coverage_percent}%`);
console.log('----------------------------------------\n');
