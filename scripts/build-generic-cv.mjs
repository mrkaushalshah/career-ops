import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(__dirname);

const cvMd = readFileSync(join(ROOT, 'cv.md'), 'utf-8');
const htmlTemplate = readFileSync(join(ROOT, 'templates/cv-template.html'), 'utf-8');
const profileYaml = readFileSync(join(ROOT, 'config/profile.yml'), 'utf-8');

// Simple parser for cv.md
function parseCvMd(md) {
  const sections = {};
  const lines = md.split('\n');
  let currentSection = null;

  for (let line of lines) {
    if (line.startsWith('## ')) {
      currentSection = line.replace('## ', '').trim();
      sections[currentSection] = [];
    } else if (currentSection && line.trim() !== '---') {
      sections[currentSection].push(line);
    }
  }

  return sections;
}

const parsed = parseCvMd(cvMd);

// Summary
const summaryText = (parsed['Professional Summary'] || []).join('\n').trim();

// Competencies
const compText = (parsed['Core Competencies'] || []).join('\n').trim();
const competenciesHtml = compText
  .split('|')
  .map(c => c.trim())
  .filter(Boolean)
  .map(c => `<span class="competency-tag">${c}</span>`)
  .join('\n      ');

// Work Experience
const expLines = parsed['Work Experience'] || [];
const jobs = [];
let currentJob = null;

for (let line of expLines) {
  if (line.startsWith('### ')) {
    if (currentJob) jobs.push(currentJob);
    const parts = line.replace('### ', '').split('|').map(s => s.trim());
    currentJob = { title: parts[0], company: parts[1] || '', period: '', location: '', bullets: [] };
  } else if (currentJob && line.startsWith('**')) {
    const match = line.match(/\*\*(.*?)\*\*\s*·?\s*(.*)/);
    if (match) {
      currentJob.period = match[1].trim();
      currentJob.location = match[2].trim();
    }
  } else if (currentJob && line.startsWith('- ')) {
    currentJob.bullets.push(line.replace('- ', '').trim());
  }
}
if (currentJob) jobs.push(currentJob);

const experienceHtml = jobs.map(job => `
    <div class="job">
      <div class="job-header">
        <span class="job-company">${job.company}</span>
        <span class="job-period">${job.period}</span>
      </div>
      <div class="job-role">${job.title} ${job.location ? `<span class="job-location">| ${job.location}</span>` : ''}</div>
      <ul>
        ${job.bullets.map(b => `<li>${b.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</li>`).join('\n        ')}
      </ul>
    </div>`).join('\n');

// Education
const eduLines = parsed['Education'] || [];
const eduText = eduLines.join('\n').trim();
const eduMatch = eduText.match(/^(.*?),\s*(.*?)\s*—\s*(\d{4})/);
let educationHtml = '';
if (eduMatch) {
  educationHtml = `
    <div class="edu-item">
      <div class="edu-header">
        <span class="edu-title">${eduMatch[1]}</span>
        <span class="edu-year">${eduMatch[2]} — ${eduMatch[3]}</span>
      </div>
    </div>`;
} else {
  educationHtml = `<div class="edu-item">${eduText}</div>`;
}

// Technical Skills
const skillLines = parsed['Technical Skills'] || [];
const skillRows = skillLines.filter(l => l.includes('|') && !l.includes('---') && !l.includes('Category'));
const skillsHtml = skillRows.map(row => {
  const cols = row.split('|').map(c => c.trim()).filter(Boolean);
  if (cols.length >= 2) {
    const cat = cols[0].replace(/\*\*/g, '');
    return `<div class="skill-item"><span class="skill-category">${cat}:</span> ${cols[1]}</div>`;
  }
  return '';
}).filter(Boolean).join('\n        ');

// Fill template
let resultHtml = htmlTemplate
  .replace(/{{LANG}}/g, 'en')
  .replace(/{{PAGE_WIDTH}}/g, '210mm')
  .replace(/{{PHOTO}}\n?/g, '')
  .replace(/{{NAME}}/g, 'Kaushal Shah')
  .replace(/{{PHONE}}/g, '+91 99744 42525')
  .replace(/{{EMAIL}}/g, 'kaushalshah750@gmail.com')
  .replace(/{{LINKEDIN_URL}}/g, 'https://linkedin.com/in/mrkaushalshah')
  .replace(/{{LINKEDIN_DISPLAY}}/g, 'linkedin.com/in/mrkaushalshah')
  .replace(/{{PORTFOLIO_URL}}/g, 'https://mrkaushalshah.com')
  .replace(/{{PORTFOLIO_DISPLAY}}/g, 'mrkaushalshah.com')
  .replace(/{{LOCATION}}/g, 'Pune, India')
  .replace(/{{SECTION_SUMMARY}}/g, 'Professional Summary')
  .replace(/{{SUMMARY_TEXT}}/g, summaryText)
  .replace(/{{SECTION_COMPETENCIES}}/g, 'Core Competencies')
  .replace(/{{COMPETENCIES}}/g, competenciesHtml)
  .replace(/{{SECTION_EXPERIENCE}}/g, 'Work Experience')
  .replace(/{{EXPERIENCE}}/g, experienceHtml)
  .replace(/{{SECTION_PROJECTS}}/g, 'Projects')
  .replace(/{{PROJECTS}}/g, '')
  .replace(/{{SECTION_EDUCATION}}/g, 'Education')
  .replace(/{{EDUCATION}}/g, educationHtml)
  .replace(/{{SECTION_CERTIFICATIONS}}/g, 'Certifications')
  .replace(/{{CERTIFICATIONS}}/g, '')
  .replace(/{{SECTION_SKILLS}}/g, 'Technical Skills')
  .replace(/{{SKILLS}}/g, `<div class="skills-grid">\n        ${skillsHtml}\n      </div>`);

// Remove empty sections (like empty Projects/Certifications)
resultHtml = resultHtml.replace(/<div class="section">\s*<div class="section-title">Projects<\/div>\s*<\/div>/g, '');
resultHtml = resultHtml.replace(/<div class="section">\s*<div class="section-title">Certifications<\/div>\s*<div class="cert-table"><\/div>\s*<\/div>/g, '');

const htmlPath = join(ROOT, 'output/cv-kaushal-shah-generic.html');
writeFileSync(htmlPath, resultHtml, 'utf-8');
console.log(`✅ HTML generated at: ${htmlPath}`);
