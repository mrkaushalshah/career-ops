// Content script for Career-Ops Assistant Chrome Extension

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "extractJobDescription") {
    try {
      // 1. Check if user has highlighted text on the page
      const selectedText = window.getSelection().toString().trim();
      if (selectedText && selectedText.length > 50) {
        sendResponse({ text: selectedText, source: "selection", title: document.title });
        return true;
      }

      // 2. Selectors for job descriptions on major platforms
      const selectors = [
        // LinkedIn
        '#job-details',
        '.jobs-description-content__text',
        '.jobs-box__html-content',
        // Glassdoor
        '.jobDescriptionContent',
        '[data-brandview="job-description"]',
        '.job-description-content',
        '.jobDescription',
        // Greenhouse / Lever / Ashby / Workable
        '.job-body',
        '.job-description',
        '.posting-container',
        '.job-board-post',
        '.ashby-job-desc',
        '#job-description',
        // General containers
        '#main',
        '#content',
        'article',
        'main',
        '[role="main"]'
      ];

      let extractedText = "";
      for (const sel of selectors) {
        const element = document.querySelector(sel);
        if (element && element.innerText.trim().length > 200) {
          extractedText = element.innerText.trim();
          sendResponse({ text: extractedText, source: `selector (${sel})`, title: document.title });
          return true;
        }
      }

      // 3. Fallback to body text
      extractedText = document.body.innerText.trim();
      if (extractedText.length > 200) {
        sendResponse({ text: extractedText, source: "body fallback", title: document.title });
      } else {
        sendResponse({ error: "Could not find a job description on this page. Please select/highlight the job description text manually." });
      }
    } catch (err) {
      sendResponse({ error: `Scraping error: ${err.message}` });
    }
  }
  return true; // Keep message channel open for async response
});
