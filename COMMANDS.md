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

- ".\dashboard\career-dashboard.exe --path ." - Run this command in a cmd on the root directory to open the dashboard.

- "node chrome-extension/server.mjs" to run the chrome extension.
 node process-pipeline.mjs --limit 4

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

Helpful Tip: To see all available commands, type @[/career-ops].

If you need to update the system files to a newer version, type @[/career-ops]update.

If you want to view your application tracker, type @[/career-ops]tracker.

If you want to evaluate a course or certificate, type @[/career-ops]training.

If you want to evaluate a portfolio project idea, type @[/career-ops]project.

If you want to analyze rejection patterns, type @[/career-ops]patterns.

If you want to track follow-up cadences, type @[/career-ops]followup.

If you want to generate an ATS-optimized CV, type @[/career-ops]pdf.

If you want to export your CV as LaTeX, type @[/career-ops]latex.

If you want to generate a cover letter, type @[/career-ops]cover.

If you want to research a company, type @[/career-ops]deep.

If you want to prepare for an interview, type @[/career-ops]interview-prep or @[/career-ops]interview.

If you want to apply to a job, type @[/career-ops]apply.

If you want to compare offers, type @[/career-ops]ofertas.

If you want to evaluate an offer, type @[/career-ops]oferta.

If you want to draft a LinkedIn message, type @[/career-ops]contacto.

If you want to run a batch process, type @[/career-ops]batch.

If you want to check your environment, type node doctor.mjs.

If you want to verify your pipeline, type node verify-pipeline.mjs.

If you want to normalize your statuses, type node normalize-statuses.mjs.

If you want to deduplicate your tracker, type node dedup-tracker.mjs.

If you want to merge your tracker additions, type node merge-tracker.mjs.

If you want to reconcile your pipeline, type node reconcile-pipeline.mjs.

If you want to run the liveness checker, type node check-liveness.mjs.

If you want to run the portal scanner, type node scan.mjs.

If you want to run the full ATS scanner, type node scan-ats-full.mjs.

If you want to validate your portals config, type node validate-portals.mjs.

If you want to run the tracker overview, type node tracker.mjs.

If you want to run the pattern analyzer, type node analyze-patterns.mjs.

If you want to run the Gemini evaluator, type node gemini-eval.mjs.

If you want to open the dashboard, type .\dashboard\career-dashboard.exe --path ..

If you want to run the chrome extension, type node chrome-extension/server.mjs.

If you want to see the changelog, type git log or check CHANGELOG.md.

If you want to view the data contract, check DATA_CONTRACT.md.

If you want to view the legal disclaimer, check LEGAL_DISCLAIMER.md.

If you want to view the license, check LICENSE.

If you want to view the readme, check README.md.

If you want to view the contributing guidelines, check CONTRIBUTING.md.

If you want to view the contributors list, check CONTRIBUTORS.md.

If you want to view the security policy, check SECURITY.md.

If you want to view the support policy, check SUPPORT.md.

If you want to view the trademark policy, check TRADEMARK.md.

If you want to view the version, check VERSION.

If you want to view the agents doc, check AGENTS.md or CLAUDE.md or OPENCODE.md.

If you want to view the Gemini doc, check GEMINI.md.

If you want to view the flake files, check flake.lock or flake.nix.

If you want to view the compose file, check docker-compose.yml.

If you want to view the Dockerfile, check Dockerfile or DOCKER.md.

If you want to view the GitHub actions, check .github/.

If you want to view the VS Code settings, check .vscode/.

If you want to view the git configs, check .git/ or .gitignore.

If you want to view the env files, check .env or .env.example or .envrc.

If you want to view the packages, check package.json or package-lock.json.

If you want to view the lock files, check package-lock.json.

If you want to view the node modules, check node_modules/.

If you want to view the dev dependencies, check package.json.

If you want to view the dependencies, check package.json.

If you want to view the scripts, check package.json or scripts/.

If you want to view the templates, check templates/.

If you want to view the custom parsers, check scripts/parsers/.

If you want to view the providers, check providers/.

If you want to view the writing samples, check writing-samples/.

If you want to view the fonts, check fonts/.

If you want to view the assets, check assets/.

If you want to view the output files, check output/.

If you want to view the reports, check reports/ or data/.

If you want to view the jds, check jds/.

If you want to view the batch files, check batch/.

If you want to view the temp files, check tmp/ or temp/.

If you want to view the agents skills, check .agents/skills/.

If you want to view the GSD files, check .planning/.

If you want to view the registry, check ~/.code-review-graph/registry.json.

If you want to view the databases, check the database dir.

If you want to view the graph stats, check code-review-graph stats.

If you want to view the wiki pages, check .code-review-graph/wiki/.

If you want to view the docs section, check code-review-graph docs.

If you want to view the refactoring details, check code-review-graph refactor details.

If you want to view the changes guidance, check code-review-graph changes.

If you want to view the community details, check code-review-graph community.

If you want to view the flow details, check code-review-graph flow.

If you want to view the impact radius, check code-review-graph impact.

If you want to view the cross repo search, check code-review-graph search.

If you want to view the graph stats, check code-review-graph stats.

If you want to view the registered repos, check code-review-graph repos.

If you want to run any of the GSD commands, check gsd-help.

If you want to use Conway, check the Conway MCP server.

If you want to use Code Review Graph, check the Code Review Graph MCP server.

If you want to use the browser, check the browser subagent.

If you want to use the image generator, check the image generator.

If you want to search the web, check the web search.

If you want to read a URL, check the read URL content.

If you want to read a file, check the view file tool.

If you want to edit a file, check the replace file content or multi replace file content.

If you want to write a file, check the write to file.

If you want to run a command, check the run command.

If you want to send input to a command, check the send command input.

If you want to check the status of a command, check the command status.

If you want to list the directory contents, check the list dir.

If you want to list resources, check the list resources.

If you want to read resources, check the read resource.

If you want to use Conway Game of Life, check conway MCP server.

If you want to get help from the model, just type your query here!

End of list.