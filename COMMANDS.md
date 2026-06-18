# Career-Ops Commands Guide

Here is a list of all the commands you can use to run the different parts of the career-ops pipeline. These are defined in your `package.json` and can be run using `npm run <command>`.

## Core System Commands
- `npm run doctor` : Runs the system health check to ensure all required configuration files (CV, profile, tracker) exist.
- `npm run update:check` : Checks if a new version of the career-ops system is available.
- `npm run update` : Applies system updates safely (your personal data will not be touched).
- `npm run rollback` : Reverts the system update if something breaks.

## Job Scanning & Evaluation
- `npm run scan` : Scans the company portals (defined in `portals.yml`) for new job postings.
- `npm run liveness` : Checks if the job postings in your pipeline are still active or have been closed.
- `npm run gemini:eval` : Runs the evaluation script on your job pipeline using the Gemini model.
- `npm run patterns` : Analyzes patterns in your evaluation scores or rejections to improve targeting.

## Tracker Management
- `npm run merge` : Merges new evaluations into your `data/applications.md` tracker (handles column mapping and prevents duplicates).
- `npm run verify` : Performs a health check on the integrity of your application pipeline.
- `npm run normalize` : Normalizes the statuses in your tracker to ensure they match canonical states (e.g., Evaluated, Applied, Rejected).
- `npm run dedup` : Finds and removes duplicate entries from your tracker.

## CV & Document Generation
- `npm run pdf` : Generates a PDF version of your CV from the HTML template.
- `npm run sync-check` : Validates that your markdown CV and templates are properly synced.

## Agent Slash Commands
If you are interacting with this repository via an Agent CLI:
- `/career-ops scan` : Equivalent to running the scan command.
- `/career-ops` : Displays the full help and all available commands.

".\dashboard\career-dashboard.exe --path ." - Run this command in a cmd on the root directory to open the dashboard.


career-ops -- Command Center

Available commands:
  /career-ops {JD}      → AUTO-PIPELINE: evaluate + report + PDF + tracker (paste text or URL)
  /career-ops pipeline  → Process pending URLs from inbox (data/pipeline.md)
  /career-ops oferta    → Evaluation only A-F (no auto PDF)
  /career-ops ofertas   → Compare and rank multiple offers
  /career-ops contacto  → LinkedIn power move: find contacts + draft message
  /career-ops deep      → Deep research prompt about company
  /career-ops interview-prep → Generate company-specific interview prep doc
  /career-ops pdf       → PDF only, ATS-optimized CV
  /career-ops training  → Evaluate course/cert against North Star
  /career-ops project   → Evaluate portfolio project idea
  /career-ops tracker   → Application status overview
  /career-ops apply     → Live application assistant (reads form + generates answers)
  /career-ops scan      → Scan portals and discover new offers
  /career-ops batch     → Batch processing with parallel workers
  /career-ops patterns  → Analyze rejection patterns and improve targeting
  /career-ops followup  → Follow-up cadence tracker: flag overdue, generate drafts
  /career-ops update    → Update career-ops system files with diff preview + compat check

Inbox: add URLs to data/pipeline.md → /career-ops pipeline
Or paste a JD directly to run the full pipeline.
