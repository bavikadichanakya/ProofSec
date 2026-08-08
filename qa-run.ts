import { test, expect, chromium } from '@playwright/test';
import path from 'path';

async function runQa() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  console.log('1. Launch Application');
  await page.goto('http://localhost:3000');
  const title = await page.title();
  console.log('Homepage loaded. Title:', title);

  console.log('2. Navigate to Scan Page');
  await page.goto('http://localhost:3000/dashboard/scan');
  
  // Click Upload tab
  await page.click('text=Upload File');
  
  // Set input file
  const filePath = path.resolve('vulnerable-app.js');
  await page.setInputFiles('input[type="file"]', filePath);
  console.log('File uploaded:', filePath);

  // Click Start Investigation
  console.log('Starting scan...');
  await page.click('text=Start Investigation');

  // Wait for navigation to timeline
  await page.waitForURL('**/timeline**', { timeout: 120000 });
  console.log('Navigated to Timeline. Waiting for completion...');

  // Wait for timeline to finish
  await page.waitForSelector('text=View Final Report', { timeout: 120000 });
  console.log('Timeline complete. Clicking View Final Report...');
  
  // Click view results
  await page.click('text=View Final Report');

  // Wait for results to load
  await page.waitForURL('**/results/latest**', { timeout: 10000 });
  console.log('Navigated to Results page.');

  // Wait for the UI to render results
  await page.waitForSelector('[data-testid="finding"]', { timeout: 10000 });

  // Evaluate and extract issues count from the DOM or localstorage
  const data = await page.evaluate(() => {
    const raw = localStorage.getItem('latestScanResult');
    return raw ? JSON.parse(raw) : null;
  });

  if (data && data.issues) {
    console.log(`Verified Backend output: ${data.issues.length} issues found.`);
    data.issues.forEach((i: any) => {
      console.log(`- ${i.metadata.title} [${i.metadata.source}] (${i.metadata.severity}) - CWE: ${i.metadata.cwe}`);
    });
    
    console.log('Metrics:', data.metrics);
  } else {
    console.log('Failed to read issues from localStorage!');
  }

  // Verify UI components exist
  const sidebarCount = await page.locator('.flex.flex-col.gap-2 button').count();
  console.log('Sidebar items count:', sidebarCount);

  const hasExplainPanel = await page.locator('text=Explainable AI Analysis').isVisible();
  console.log('Explain panel visible:', hasExplainPanel);

  const hasMonaco = await page.locator('.monaco-editor').isVisible();
  console.log('Monaco editor visible:', hasMonaco);

  // Take a screenshot of the results for evidence
  await page.screenshot({ path: 'qa-results-evidence.png', fullPage: true });

  await browser.close();
}

runQa().catch(console.error);
