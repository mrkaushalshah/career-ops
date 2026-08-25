import { readFileSync, writeFileSync, existsSync } from 'fs';
import yaml from 'js-yaml';
import { buildLocationFilter } from '../scan.mjs';

const APPLICATIONS_PATH = 'data/applications.md';
const SCAN_HISTORY_PATH = 'data/scan-history.tsv';
const PORTALS_PATH = 'portals.yml';

// 1. Load the location filter
const config = yaml.load(readFileSync(PORTALS_PATH, 'utf-8'));
const locationFilter = buildLocationFilter(config.location_filter);

// 2. Load scan-history to map URLs to locations
const urlLocations = new Map();
if (existsSync(SCAN_HISTORY_PATH)) {
  const lines = readFileSync(SCAN_HISTORY_PATH, 'utf-8').split('\n');
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split('\t');
    if (parts.length >= 7) {
      const url = parts[0];
      const location = parts[6];
      urlLocations.set(url, location);
    }
  }
}

// 3. Process applications.md
let content = readFileSync(APPLICATIONS_PATH, 'utf-8');
const lines = content.split('\n');
let changed = 0;
let unknown = 0;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  // Match the table row format, assuming URL is in the first column or embedded in the report link
  if (line.trim().startsWith('|') && line.includes('Evaluated')) {
    // Extract the URL from the report if possible, or we just extract the report ID and check if we can find the URL
    // Actually, applications.md doesn't store the original URL directly, it stores a link to the report.
    // Let's extract the report ID and read the report to get the URL.
    const reportMatch = line.match(/\[\d+\]\((?:[.]{2}\/)?reports\/(\d+-[^)]+\.md)\)/);
    if (reportMatch) {
      const reportFile = `reports/${reportMatch[1]}`;
      if (existsSync(reportFile)) {
        const reportContent = readFileSync(reportFile, 'utf-8');
        const urlMatch = reportContent.match(/\*\*URL:\*\*\s*(https?:\/\/[^\s]+)/);
        if (urlMatch) {
          const url = urlMatch[1];
          const location = urlLocations.get(url);
          if (location !== undefined) {
            if (!locationFilter(location)) {
              // Location is invalid, rewrite 'Evaluated' to 'SKIP' and append note
              lines[i] = line.replace(/\|\s*Evaluated\s*\|/, '| SKIP      |').replace(/\|$/, ' Invalid Location: ' + location + ' |');
              console.log(`Skipping: ${url} (Location: ${location})`);
              changed++;
            }
          } else {
            unknown++;
          }
        }
      }
    }
  }
}

if (changed > 0) {
  writeFileSync(APPLICATIONS_PATH, lines.join('\n'), 'utf-8');
  console.log(`\nSuccess! Changed ${changed} jobs to SKIP based on location.`);
} else {
  console.log('\nNo matching jobs found with invalid locations.');
}
console.log(`${unknown} jobs did not have a location in scan-history.tsv.`);
