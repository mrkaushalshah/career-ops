# Career-Ops Chrome Extension Assistant

A local, browser-native Chrome Extension that replicates the **career-ops** resume-tailoring process directly in your browser. 

It scrapes job descriptions from job portals (LinkedIn, Greenhouse, Lever, etc.), lets you inspect your profile, and uses LLM APIs (Google Gemini or OpenAI) client-side to output an ATS-optimized, beautifully styled CV PDF.

---

## Features

1. **Active Tab Scraping**: Extracts the Job Description from the current tab with a single click (handles selectors for LinkedIn, Greenhouse, Lever, Ashby, etc.).
2. **Local & Private**: All API calls are made directly from your browser to Google/OpenAI using your own API Key. Your CV details are saved securely in local extension storage.
3. **Double Engine Support**: Works with **Google Gemini** (e.g. `gemini-2.5-flash` - free tier available) and **OpenAI** (e.g. `gpt-4o-mini`).
4. **Pre-Seeded profile**: Comes pre-populated with your own profile contact details and work history from `cv.md` for zero-friction setup.
5. **A4 ATS-Optimized PDF Export**: Compiles tailored CV data into the exact CSS typography (Space Grotesk + DM Sans, dual-tone accent colors) from the main `career-ops` repository, launching Chrome's native Print engine to save a clean, selectable PDF.

---

## Installation Guide

1. Open **Google Chrome** and navigate to `chrome://extensions/`.
2. Toggle the **Developer mode** switch in the top-right corner to **ON**.
3. Click the **Load unpacked** button in the top-left.
4. Select the directory: `D:\Projects\career-ops\chrome-extension` (where the manifest is located).
5. The extension is now loaded! Pin the **Career-Ops Assistant** icon (rocket emoji) to your toolbar for easy access.

---

## How to Use

### 1. Configure the Extension
* Click the extension icon in your toolbar.
* Navigate to **API Config**: Select your provider (Gemini recommended), paste your API Key, and save.
* Navigate to **Base CV** and **Profile** to review or update your resume source of truth (pre-seeded with your current portfolio details).

### 2. Tailor a Resume
* Open any job posting on Chrome (e.g., LinkedIn, a Greenhouse application page, or a Lever board).
* Click the **Career-Ops Assistant** extension.
* Under the **Tailor** tab, click **Scrape Active Page**. The extension will scan the page structure and pull the job description text, company name, and role title.
  * *Tip: If the page layout is unusual or fails to scrape, simply highlight the job description text on the page and click Scrape, or paste it manually.*
* Click the **Tailor CV & Generate PDF** button.
* Watch the live orchestration logs. Once completed, a new tab will open with a full A4-preview of your tailored resume.
* In the preview tab, click **Save as PDF** to open the browser's native print manager. Set the destination to **Save as PDF** and make sure background graphics are enabled to render the premium gradients.
