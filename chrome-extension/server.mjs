import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import util from 'util';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

// Load .env
try {
  const dotenv = await import('dotenv');
  dotenv.config({ path: path.resolve(__dirname, '..', '.env') });
} catch (err) {
  // dotenv optional
}

const execFileAsync = util.promisify(execFile);

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'OPTIONS, POST, GET',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json'
};

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, headers);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, headers);
    res.end(JSON.stringify({ status: 'running', workspace: path.resolve(__dirname, '..') }));
    return;
  }

  if (req.method === 'POST' && req.url === '/evaluate') {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });

    req.on('end', async () => {
      let tempFilePath = '';
      try {
        const payload = JSON.parse(body);
        const { url, jd, company, role } = payload;

        if (!jd) {
          res.writeHead(400, headers);
          res.end(JSON.stringify({ error: 'Job description (jd) is required.' }));
          return;
        }

        const outputDir = path.resolve(__dirname, '..', 'output');
        if (!fs.existsSync(outputDir)) {
          fs.mkdirSync(outputDir, { recursive: true });
        }

        // Write JD to a temp file to avoid CLI argument length limit on Windows
        const tempFilename = `temp-jd-${Date.now()}.txt`;
        tempFilePath = path.join(outputDir, tempFilename);
        fs.writeFileSync(tempFilePath, jd, 'utf-8');

        // Choose script based on available environment variables
        const hasOpenAI = !!process.env.OPENAI_API_KEY;
        const hasGemini = !!process.env.GEMINI_API_KEY;
        
        if (!hasOpenAI && !hasGemini) {
          res.writeHead(400, headers);
          res.end(JSON.stringify({ error: 'Neither OPENAI_API_KEY nor GEMINI_API_KEY was found in local .env file.' }));
          try { fs.unlinkSync(tempFilePath); } catch (e) {}
          return;
        }

        const script = hasOpenAI ? 'openai-eval.mjs' : 'gemini-eval.mjs';
        const scriptPath = path.resolve(__dirname, '..', script);

        const args = ['--file', tempFilePath];
        if (url) {
          args.push('--url', url);
        }

        const projectRoot = path.resolve(__dirname, '..');
        
        const { stdout, stderr } = await execFileAsync(process.execPath, [scriptPath, ...args], {
          cwd: projectRoot,
          env: { ...process.env }
        });

        // Clean up temp file immediately
        try { fs.unlinkSync(tempFilePath); tempFilePath = ''; } catch (e) {}

        // Parse stdout for the score summary and report filename
        const evaluationText = stdout;
        const summaryMatch = evaluationText.match(/---SCORE_SUMMARY---\s*([\s\S]*?)---END_SUMMARY---/);
        
        let parsedCompany = company || 'Unknown';
        let parsedRole = role || 'Unknown';
        let score = '?';
        let archetype = 'Unknown';
        let legitimacy = 'Unknown';

        if (summaryMatch) {
          const block = summaryMatch[1];
          const extract = (key) => {
            const prefix = `${key}:`;
            for (const line of block.split('\n')) {
              if (line.trim().startsWith(prefix)) {
                return line.replace(prefix, '').trim();
              }
            }
            return '';
          };
          const extCompany = extract('COMPANY');
          if (extCompany && extCompany.toLowerCase() !== 'unknown' && extCompany.toLowerCase() !== 'n/a') {
            parsedCompany = extCompany;
          }
          const extRole = extract('ROLE');
          if (extRole && extRole.toLowerCase() !== 'unknown' && extRole.toLowerCase() !== 'n/a') {
            parsedRole = extRole;
          }
          score = extract('SCORE') || score;
          archetype = extract('ARCHETYPE') || archetype;
          legitimacy = extract('LEGITIMACY') || legitimacy;
        }

        // Find the saved report file path
        const reportSavedMatch = evaluationText.match(/Report saved:\s*(reports\/\S+)/i);
        let reportRelativePath = '';
        if (reportSavedMatch) {
          reportRelativePath = reportSavedMatch[1];
        }

        res.writeHead(200, headers);
        res.end(JSON.stringify({
          success: true,
          company: parsedCompany,
          role: parsedRole,
          score,
          archetype,
          legitimacy,
          reportPath: reportRelativePath,
          stdout
        }));

      } catch (err) {
        console.error('Server evaluation error:', err);
        if (tempFilePath && fs.existsSync(tempFilePath)) {
          try { fs.unlinkSync(tempFilePath); } catch (e) {}
        }
        res.writeHead(500, headers);
        res.end(JSON.stringify({ error: `Evaluation failed: ${err.message}` }));
      }
    });
    return;
  }

  if (req.method === 'POST' && req.url === '/save') {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });

    req.on('end', async () => {
      try {
        const payload = JSON.parse(body);
        const { company, role, url, score, legitimacy, archetype, evaluation, tailoredCv, profile, coverLetter } = payload;

        if (!company || !role) {
          res.writeHead(400, headers);
          res.end(JSON.stringify({ error: 'Company and Role are required fields.' }));
          return;
        }

        const reportsDir = path.resolve(__dirname, '..', 'reports');
        const dataDir = path.resolve(__dirname, '..', 'data');
        const outputDir = path.resolve(__dirname, '..', 'output');

        if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
        if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
        if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

        const files = fs.readdirSync(reportsDir)
          .filter(f => /^\d{3}-/.test(f))
          .map(f => parseInt(f.slice(0, 3)))
          .filter(n => !isNaN(n));
        const nextNum = String(files.length === 0 ? 1 : Math.max(...files) + 1).padStart(3, '0');

        const companySlug = company.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unknown';
        const today = new Date().toISOString().split('T')[0];
        
        const reportFilename = `${nextNum}-${companySlug}-${today}.md`;
        const reportPath = path.join(reportsDir, reportFilename);
        
        const reportContent = `# Evaluation: ${company} — ${role}

**Date:** ${today}
**Archetype:** ${archetype || 'Unknown'}
**Score:** ${score || '?'}/5
**Legitimacy:** ${legitimacy || 'Unknown'}
**PDF:** pending (generated via Extension)
**Tool:** Career-Ops Chrome Extension
**URL:** ${url || 'N/A'}

---

## A) Role Summary
${evaluation?.role_summary || 'N/A'}

## B) Match with CV
${evaluation?.match_details || 'N/A'}

### Gaps
${evaluation?.gaps || 'N/A'}

## C) Level and Strategy
${evaluation?.level_strategy || 'N/A'}

## D) Customization Plan
${evaluation?.customization_plan || 'N/A'}

## E) Interview Plan
${evaluation?.interview_plan || 'N/A'}

## F) Posting Legitimacy Signals
${evaluation?.legitimacy_details || 'N/A'}
`;

        fs.writeFileSync(reportPath, reportContent, 'utf-8');

        const trackerPath = path.join(dataDir, 'applications.md');
        let trackerText = '';
        if (fs.existsSync(trackerPath)) {
          trackerText = fs.readFileSync(trackerPath, 'utf-8');
        } else {
          trackerText = `# Applications Tracker\n\n| # | Date | Company | Role | Score | Status | PDF | Report | Notes |\n|---|------|---------|------|-------|--------|-----|--------|-------|\n`;
        }

        const tsvSafe = (v) => String(v ?? '').replace(/[\t\r\n|]+/g, ' ').trim();
        const scoreVal = score ? (score.includes('/5') ? score : `${score}/5`) : '?/5';
        const reportLink = `[${nextNum}](reports/${reportFilename})`;
        
        const newRow = `| ${parseInt(nextNum, 10)} | ${today} | ${tsvSafe(company)} | ${tsvSafe(role)} | ${scoreVal} | Evaluated | ✅ | ${reportLink} | Generated via Chrome Extension |`;
        
        const lines = trackerText.split('\n');
        let tableHeaderIndex = -1;
        for (let i = 0; i < lines.length; i++) {
          if (lines[i].includes('| Company | Role |')) {
            tableHeaderIndex = i + 1;
            break;
          }
        }

        if (tableHeaderIndex !== -1 && tableHeaderIndex + 1 < lines.length) {
          lines.splice(tableHeaderIndex + 1, 0, newRow);
          trackerText = lines.join('\n');
        } else {
          trackerText += `\n${newRow}`;
        }
        
        fs.writeFileSync(trackerPath, trackerText, 'utf-8');

        // Save tailored HTML CV for backup
        const candidate = profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'candidate';
        const htmlFilename = `cv-${candidate}-${companySlug}.html`;
        const htmlPath = path.join(outputDir, htmlFilename);
        const cvDump = `<!-- Tailored CV JSON Dump -->\n<script id="tailored-data" type="application/json">\n${JSON.stringify(tailoredCv, null, 2)}\n</script>`;
        fs.writeFileSync(htmlPath, cvDump, 'utf-8');

        // Save Cover Letter text if present
        if (coverLetter) {
          const letterFilename = `cover-letter-${companySlug}.txt`;
          const letterPath = path.join(outputDir, letterFilename);
          fs.writeFileSync(letterPath, coverLetter, 'utf-8');
        }

        res.writeHead(200, headers);
        res.end(JSON.stringify({ 
          success: true, 
          reportFile: reportFilename, 
          number: nextNum,
          path: reportPath 
        }));

      } catch (err) {
        console.error('Server save error:', err);
        res.writeHead(500, headers);
        res.end(JSON.stringify({ error: `Failed to save: ${err.message}` }));
      }
    });
  } else {
    res.writeHead(404, headers);
    res.end(JSON.stringify({ error: 'Endpoint not found.' }));
  }
});

server.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`🚀 Career-Ops Sidecar Server running on http://localhost:${PORT}`);
  console.log(`📂 Connected Workspace: ${path.resolve(__dirname, '..')}`);
  console.log(`======================================================\n`);
});
