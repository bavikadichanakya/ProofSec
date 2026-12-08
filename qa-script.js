const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  let report = {
    passed: [],
    failed: [],
    bugs: [],
    performance: {}
  };

  const start = Date.now();

  try {
    console.log("Phase 1: Scan Execution");
    await page.goto('http://localhost:3000/dashboard/scan');
    report.passed.push("Open /dashboard/scan");

    // Click "Upload File" tab
    await page.getByText('Upload File').click();

    // Upload vulnerable-app.js
    const filePath = path.join(__dirname, 'vulnerable-app.js');
    await page.setInputFiles('input[type="file"]', filePath);
    
    // Wait for file to be recognized
    await page.waitForTimeout(500);

    // Start Investigation
    const scanStart = Date.now();
    await page.getByRole('button', { name: /Start Investigation/i }).click();

    // Wait for timeline animation to finish and click "View Final Report"
    await page.getByRole('button', { name: /View Final Report/i }).click({ timeout: 120000 }).catch(() => console.log("Failed to click View Final Report"));

    // Wait for results to render
    await page.waitForSelector('[data-testid="finding"]', { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(2000); // Wait for animations to finish
    await page.screenshot({ path: 'scan-results.png' });
    
    report.performance.scanDuration = Date.now() - scanStart;
    report.passed.push("Scan finished");

    console.log("Phase 2: Finding Validation");
    // Get all findings text
    const textContent = await page.evaluate(() => document.body.innerText);
    
    const expected = [
      "SQL Injection",
      "Command Injection",
      "Path Traversal",
      "Reflected XSS",
      "Hardcoded Secret",
      "Broken Access Control",
      "Information Disclosure"
    ];

    let foundAll = true;
    for (let ex of expected) {
      if (textContent.includes(ex) || textContent.toLowerCase().includes(ex.toLowerCase())) {
        report.passed.push(`Detected: ${ex}`);
      } else {
        report.failed.push(`Missing: ${ex}`);
        report.bugs.push(`Missing finding for ${ex}`);
        foundAll = false;
      }
    }

    if (textContent.includes("Fallback Mock Finding")) {
      report.failed.push("Fallback mock finding appeared incorrectly.");
      report.bugs.push("Fallback mock should only appear when both static and AI engines fail.");
    }

    if (textContent.includes("upload.tmp") || textContent.includes("scan-")) {
      report.failed.push("Temporary path leaked to UI.");
      report.bugs.push("Temporary paths like upload.tmp or scan-* are visible in the UI.");
    } else {
      report.passed.push("Original filenames preserved (no temp paths)");
    }

    console.log("Phase 3-6: UI Components");
    // Click on findings
    // Find all finding elements in the sidebar. We'll rely on role="button" or specific classes if possible.
    // Let's just click text containing "SQL Injection"
    const clickAndVerify = async (name) => {
      try {
        await page.getByText(name, { exact: false }).first().click();
        await page.waitForTimeout(500);
        const body = await page.evaluate(() => document.body.innerText);
        
        if (body.includes("No code snippet")) {
          report.bugs.push(`"No code snippet" found for ${name}`);
        }
        
        // Verify Monaco highlight
        const monacoContent = await page.evaluate(() => {
          const lines = document.querySelectorAll('.view-line');
          return lines.length > 0;
        });

        if (!monacoContent) {
          report.bugs.push(`Monaco Editor failed to render for ${name}`);
        }

        report.passed.push(`UI Component verified for ${name}`);
      } catch (e) {
        report.bugs.push(`Failed to interact with finding: ${name}`);
      }
    }

    if (foundAll) {
      await clickAndVerify("SQL Injection");
      await clickAndVerify("Hardcoded Secret");
    }

    console.log("Phase 7: React Flow Validation");
    try {
      await page.getByRole('tab', { name: /Flow/i }).click().catch(() => {});
      const hasNodes = await page.evaluate(() => {
        return document.querySelectorAll('.react-flow__node').length > 0;
      });
      if (!hasNodes) {
        report.bugs.push("React Flow graph did not render any nodes");
      } else {
        report.passed.push("React Flow graph rendered successfully");
      }
    } catch (e) {
      report.bugs.push("Failed to verify React Flow");
    }

    console.log("Phase 8: Replay Pipeline");
    // Click Replay
    try {
      await page.getByText('Replay Pipeline').click();
      await page.waitForTimeout(2000); // Let the animation play a bit
      const replayText = await page.evaluate(() => document.body.innerText);
      
      const stages = [
        "FileDiscoveryStage",
        "StaticAnalysisStage",
        "AIFallbackAnalysisStage",
        "EvidenceExtractionStage"
      ];
      for (let stage of stages) {
        if (!replayText.includes(stage)) {
          report.bugs.push(`Replay missing stage: ${stage}`);
        }
      }
      report.passed.push("Replay pipeline validated");
    } catch (e) {
      report.bugs.push("Failed to interact with Replay Pipeline");
    }

    console.log("Phase 9: Failure Testing (Invalid File)");
    try {
      await page.goto('http://localhost:3000/dashboard/scan');
      await page.getByText('Upload File').click();
      const emptyPath = path.join(__dirname, 'empty.txt');
      fs.writeFileSync(emptyPath, '');
      await page.setInputFiles('input[type="file"]', emptyPath);
      await page.waitForTimeout(500);
      await page.getByRole('button', { name: /Start Investigation/i }).click();
      
      // Wait for timeline animation to finish and click "View Final Report"
      await page.getByRole('button', { name: /View Final Report/i }).click({ timeout: 120000 }).catch(() => console.log("Failed to click View Final Report in Phase 9"));
      await page.waitForSelector('[data-testid="finding"]', { timeout: 10000 }).catch(() => {});

      const text = await page.evaluate(() => document.body.innerText);
      if (text.includes("Fallback Mock Finding")) {
        report.passed.push("Empty file triggered Fallback Mock finding appropriately");
      } else {
        report.bugs.push("Empty file did not trigger expected fallback behavior");
      }
    } catch (e) {
      report.bugs.push("Failure testing crashed");
    }

  } catch (err) {
    console.error("Test execution error:", err);
    report.failed.push("Execution error: " + err.message);
  }

  report.performance.totalTestTime = Date.now() - start;

  console.log("================ VALIDATION REPORT ================");
  console.log(JSON.stringify(report, null, 2));
  
  await browser.close();
})();
