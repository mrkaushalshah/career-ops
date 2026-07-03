#!/usr/bin/env node
/**
 * process-pipeline.mjs — Autonomous Pipeline Processor for career-ops
 *
 * Scrapes pending job listings from `data/pipeline.md` using Playwright,
 * evaluates them using `openai-eval.mjs` (OpenAI API), and moves them
 * to the "Procesadas" section.
 *
 * Usage:
 *   node process-pipeline.mjs              # Processes up to 5 jobs
 *   node process-pipeline.mjs --limit 10   # Processes up to 10 jobs
 */

import { readFileSync, writeFileSync, existsSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import { chromium } from 'playwright';

// Load .env
try {
  const { config } = await import('dotenv');
  config();
} catch {
  // dotenv optional
}

const ROOT = dirname(fileURLToPath(import.meta.url));
const PIPELINE_PATH = join(ROOT, 'data', 'pipeline.md');

// CLI Args
const args = process.argv.slice(2);
let limit = 5;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--limit' && args[i + 1]) {
    limit = parseInt(args[++i], 10);
  }
}

if (!existsSync(PIPELINE_PATH)) {
  console.error(`❌  Pipeline file not found at: ${PIPELINE_PATH}`);
  process.exit(1);
}

if (!process.env.OPENAI_API_KEY) {
  console.error('❌  OPENAI_API_KEY is not defined in .env');
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Main Loop
// ---------------------------------------------------------------------------
async function run() {
  console.log(`\n🚀  Starting pipeline processor (Limit: ${limit})...`);

  // 1. Read pipeline.md
  let pipelineText = readFileSync(PIPELINE_PATH, 'utf-8');

  // Regex to match pending URLs
  const pendingRegex = /^\s*-\s*\[\s*\]\s*(https?:\/\/\S+)(?:\s*\|\s*([^|\n]+)\s*\|\s*([^|\n]+))?/gm;
  const matches = [...pipelineText.matchAll(pendingRegex)];

  if (matches.length === 0) {
    console.log('✅  No pending jobs found in data/pipeline.md.');
    process.exit(0);
  }

  const toProcess = matches.slice(0, limit);
  console.log(`Found ${matches.length} pending jobs. Processing first ${toProcess.length}...`);

  // Launch Playwright browser
  console.log('🌐  Launching browser...');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  });

  const results = [];

  for (const match of toProcess) {
    const rawLine = match[0];
    const url = match[1];
    const companyHint = (match[2] || '').trim();
    const titleHint = (match[3] || '').trim();

    console.log(`\n------------------------------------------------------------`);
    console.log(`Scraping: ${companyHint || 'Unknown'} — ${titleHint || 'Unknown'}`);
    console.log(`URL: ${url}`);

    const page = await context.newPage();
    let jdText = '';
    let pageTitle = '';

    try {
      // Navigate with timeout
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      pageTitle = await page.title();

      // Wait for dynamic content / hydration
      for (let attempt = 0; attempt < 30; attempt++) {
        await page.waitForTimeout(500);
        jdText = await page.evaluate(() => {
          // Try to locate main JD containers for Greenhouse/Lever/Ashby
          const selectors = [
            '#main', '.job-body', '.job-description', '#content', 'article', 
            'main', '[role="main"]', '.posting-container', '.job-board-post'
          ];
          for (const sel of selectors) {
            const el = document.querySelector(sel);
            if (el && el.innerText.length > 500) {
              return el.innerText;
            }
          }
          // Fallback to body
          return document.body.innerText;
        });
        
        if (jdText && jdText.length >= 200) {
          break;
        }
      }

      if (!jdText || jdText.length < 200) {
        throw new Error('Could not extract meaningful text from page.');
      }

    } catch (err) {
      console.error(`⚠️  Scrape error for ${url}:`, err.message);
      console.log('🔄  Attempting HTTP fetch fallback...');
      try {
        const response = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
          }
        });
        if (!response.ok) {
          throw new Error(`HTTP fetch failed with status ${response.status}`);
        }
        const html = await response.text();
        // Extract inner text by stripping tags
        let cleanText = html
          .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
          .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/\s+/g, ' ')
          .trim();
          
        if (cleanText.length >= 200) {
          jdText = cleanText;
          console.log(`✅  HTTP fetch fallback successful! (${jdText.length} chars)`);
        } else {
          throw new Error('HTTP fallback fetched insufficient text.');
        }
      } catch (fallbackErr) {
        console.error(`⚠️  HTTP fallback failed:`, fallbackErr.message);
        results.push({
          url,
          status: 'error',
          error: `${err.message} (HTTP fallback: ${fallbackErr.message})`,
          company: companyHint || 'Unknown',
          role: titleHint || 'Unknown',
        });
        await page.close();
        continue;
      }
    }

    await page.close();

    // 2. Evaluate using openai-eval.mjs
    console.log(`Evaluating JD (${jdText.length} chars) using OpenAI...`);
    try {
      const output = execFileSync(process.execPath, [
        join(ROOT, 'openai-eval.mjs'),
        '--no-save' // We'll save it ourselves to get report details
      ], {
        input: jdText,
        encoding: 'utf-8',
        env: process.env,
      });

      // Parse the score summary from the CLI output
      const summaryMatch = output.match(/---SCORE_SUMMARY---\s*([\s\S]*?)---END_SUMMARY---/);
      let company = companyHint || 'Unknown';
      let role = titleHint || 'Unknown';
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
        company = extract('COMPANY') || company;
        role = extract('ROLE') || role;
        score = extract('SCORE') || score;
        archetype = extract('ARCHETYPE') || archetype;
        legitimacy = extract('LEGITIMACY') || legitimacy;
      }

      // Save report & TSV
      const reportsDir = join(ROOT, 'reports');
      const nextNum = (() => {
        if (!existsSync(reportsDir)) return '001';
        const files = readdirSync(reportsDir)
          .filter(f => /^\d{3}-/.test(f))
          .map(f => parseInt(f.slice(0, 3)))
          .filter(n => !isNaN(n));
        return String(files.length === 0 ? 1 : Math.max(...files) + 1).padStart(3, '0');
      })();

      const companySlug = company.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unknown';
      const today = new Date().toISOString().split('T')[0];
      const filename = `${nextNum}-${companySlug}-${today}.md`;
      
      const reportContent = `# Evaluation: ${company} — ${role}

**Date:** ${today}
**Archetype:** ${archetype}
**Score:** ${score}/5
**Legitimacy:** ${legitimacy}
**PDF:** pending
**Tool:** OpenAI (gpt-4o-mini)
**URL:** ${url}

---

${output.replace(/---SCORE_SUMMARY---[\s\S]*?---END_SUMMARY---/, '').trim()}
`;

      writeFileSync(join(reportsDir, filename), reportContent, 'utf-8');

      // Create TSV
      const trackerAdditionsDir = join(ROOT, 'batch', 'tracker-additions');
      const tsvSafe = (v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ').trim();
      const trackerFields = [
        String(parseInt(nextNum, 10)),
        today,
        tsvSafe(company),
        tsvSafe(role),
        score && parseFloat(score) < 3.5 ? 'SKIP' : 'Evaluated',
        score.includes('/5') ? score : `${score}/5`,
        '❌',
        `[${nextNum}](reports/${filename})`,
        'OpenAI pipeline evaluation',
      ];
      writeFileSync(join(trackerAdditionsDir, `${nextNum}-${companySlug}.tsv`), `${trackerFields.join('\t')}\n`, 'utf-8');

      console.log(`✅  Evaluated: ${company} — ${role} (Score: ${score}/5)`);
      results.push({
        url,
        status: 'success',
        num: nextNum,
        company,
        role,
        score,
        pdf: '❌'
      });

    } catch (evalErr) {
      console.error('❌  Evaluation failed:', evalErr.message);
      results.push({
        url,
        status: 'error',
        error: `Evaluation failed: ${evalErr.message}`,
        company: companyHint || 'Unknown',
        role: titleHint || 'Unknown',
      });
    }
  }

  await browser.close();

  // 3. Update data/pipeline.md and run merge-tracker.mjs
  console.log('\n🔄  Updating data/pipeline.md...');
  let currentPipeline = readFileSync(PIPELINE_PATH, 'utf-8');

  for (const res of results) {
    // Escape regex characters in URL
    const escapedUrl = res.url.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const lineRegex = new RegExp(`^\\s*-\\s*\\[\\s*\\]\\s*${escapedUrl}.*$`, 'm');

    if (res.status === 'success') {
      // Remove from ## Pendientes
      currentPipeline = currentPipeline.replace(lineRegex, '').replace(/\n{3,}/g, '\n\n');

      // Add to ## Procesadas
      const processedLine = `- [x] #${res.num} | ${res.url} | ${res.company} | ${res.role} | ${res.score}/5 | PDF ${res.pdf}`;
      const marker = '## Procesadas';
      const pIdx = currentPipeline.indexOf(marker);
      if (pIdx !== -1) {
        currentPipeline = currentPipeline.slice(0, pIdx + marker.length) + `\n\n${processedLine}` + currentPipeline.slice(pIdx + marker.length);
      } else {
        currentPipeline += `\n\n## Procesadas\n\n${processedLine}\n`;
      }
    } else {
      // Mark as error
      currentPipeline = currentPipeline.replace(lineRegex, `- [!] ${res.url} — Error: ${res.error}`);
    }
  }

  writeFileSync(PIPELINE_PATH, currentPipeline, 'utf-8');

  // Run merge-tracker.mjs
  try {
    console.log('📊  Merging evaluations into applications.md...');
    execFileSync(process.execPath, [join(ROOT, 'merge-tracker.mjs')], {
      cwd: ROOT,
      stdio: 'inherit',
    });
  } catch (mergeErr) {
    console.error('⚠️  Failed to merge tracker additions:', mergeErr.message);
  }

  // Print final summary
  console.log('\n' + '═'.repeat(66));
  console.log('  PIPELINE PROCESSING SUMMARY');
  console.log('═'.repeat(66));
  console.log(`Processed: ${results.length} jobs`);
  for (const res of results) {
    if (res.status === 'success') {
      console.log(`  [x] #${res.num} | ${res.company} — ${res.role} | Score: ${res.score}/5`);
    } else {
      console.log(`  [!] ERROR | ${res.company} — ${res.role} | ${res.error}`);
    }
  }
  console.log('═'.repeat(66) + '\n');
}

run().catch(console.error);
