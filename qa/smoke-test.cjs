'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const file = path.join(root, 'index.html');
const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
const loops = Math.max(1, Number.parseInt(process.env.LOOP_CYCLES || '3', 10));
const expectedMinimum = 330;

(async () => {
  assert.ok(fs.existsSync(file), 'index.html is missing');
  let server = null;
  const guestStore = new Map();

  if (!process.env.BASE_URL) {
    server = http.createServer(async (req, res) => {
      const route = new URL(req.url, base).pathname;
      if (route === '/favicon.ico') return res.writeHead(204).end();

      if (route === '/api/progress') {
        let raw = '';
        for await (const chunk of req) raw += chunk;
        const body = raw ? JSON.parse(raw) : {};
        if (req.method === 'POST') {
          res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
          return res.end(JSON.stringify({ state: guestStore.get(body.guestId) || null }));
        }
        if (req.method === 'PUT') {
          guestStore.set(body.guestId, body.state);
          res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
          return res.end(JSON.stringify({ ok: true }));
        }
        return res.writeHead(405).end();
      }

      if (route !== '/' && route !== '/index.html') return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    await new Promise(resolve => server.listen(4173, '127.0.0.1', resolve));
  }

  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  const page = await context.newPage();
  const pageErrors = [], consoleErrors = [], failedRequests = [];
  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('requestfailed', r => failedRequests.push({ url: r.url(), error: r.failure()?.errorText || 'unknown' }));

  try {
    const response = await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
    assert.equal(response.status(), 200);
    assert.equal(await page.title(), 'Placement OS — 2027 Company Coding Intelligence');
    assert.equal(await page.locator('#view-bank').evaluate(e => e.classList.contains('active')), true, 'question bank is the landing page');
    const runtimeQuestionCount = await page.evaluate(() => window.__PLACEMENT_QA__.questionCount);
    const displayedQuestionCount = Number(await page.locator('#statTotal').innerText());
    console.log('Question count diagnostic:', JSON.stringify({ runtimeQuestionCount, displayedQuestionCount, externalRecentQuestions: (await page.evaluate(() => window.__PLACEMENT_QA__.externalRecentCount)) }));
    assert.equal(displayedQuestionCount, runtimeQuestionCount, 'displayed question count matches actual bank records');
    assert.equal(await page.locator('#navTotal').innerText(), String(runtimeQuestionCount), 'sidebar count matches dashboard');
    await page.locator('[data-view="trends"]').click();
    assert.equal(await page.locator('#trendTotal').innerText(), String(runtimeQuestionCount), 'Radar count matches dashboard');
    assert.equal(await page.locator('#trendBreakdown').innerText(), '220 original + 111 tracker additions + 11 recent leads', 'Radar breakdown reconciles to bank count');
    assert.equal(await page.locator('.report-card').count(), 6, 'Radar shows six concise company cards');
    assert.equal(await page.locator('#view-trends').innerText().then(t => t.includes('Reddit review signal')), false, 'PrepInsta review panel is removed');
    assert.equal(await page.locator('#view-trends').innerText().then(t => t.includes('I did not find')), false, 'Wipro copy is public-facing');
    await page.locator('[data-view="bank"]').first().click();
    const concepts = await page.locator('#filterPattern option').evaluateAll(xs => xs.slice(1).map(x => x.value));
    assert.ok(concepts.includes('DP'), 'DP is available as a concept filter');
    assert.ok(concepts.includes('Linked List'), 'Linked List is available as a concept filter');
    await page.locator('#filterPattern').selectOption('DP');
    assert.ok(await page.locator('#questionList .question-card').count() > 0, 'DP concept filter returns questions');
    await page.locator('#clearFiltersBtn').click();
    await page.locator('#globalSearch').fill('Q013');
    const title013 = await page.locator('#card-Q013 .simple-question-title').innerText();
    assert.match(title013, /Longest Substring Without Repeating Characters/i, 'question title uses the problem, not its algorithm concept');
    assert.doesNotMatch(title013, /Strings \+ sliding window/i, 'concept label is not the question title');
    await page.locator('#clearFiltersBtn').click();
    assert.ok(runtimeQuestionCount >= expectedMinimum, 'question bank contains at least 330 records');
    try { await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent === 'Saved privately to cloud', null, { timeout: 15000 }); } catch (error) { const status = await page.locator('#syncStatus').textContent().catch(() => 'missing'); const guest = await page.locator('#guestStatus').textContent().catch(() => 'missing'); throw new Error('Initial guest sync failed. status=' + status + '; guest=' + guest + '; pageErrors=' + JSON.stringify(pageErrors) + '; consoleErrors=' + JSON.stringify(consoleErrors) + '; cause=' + error.message); }
    const guestId = await page.evaluate(() => localStorage.getItem('placement_os_guest_id_v1'));
    assert.match(guestId, /^[0-9a-f-]{36}$/i, 'a unique anonymous guest identity is created');

    assert.equal(await page.locator('[data-view="studylog"]').count(), 0, 'study log removed');
    assert.equal(await page.locator('#view-studylog').count(), 0, 'study log view removed');
    assert.equal(await page.locator('#exportBtn, #importBtn, #resetBtn').count(), 0, 'manage data controls removed');
    assert.equal(await page.locator('#sidebar').innerText().then(t => t.includes('Manage data')), false);

    const expectedSections = ['Coding & DSA', 'SQL', 'DBMS', 'Core CS', 'Aptitude', 'Puzzles & Game Logic'];
    const options = await page.locator('#filterSection option').evaluateAll(xs => xs.slice(1).map(x => x.value));
    assert.deepEqual(options, expectedSections, 'separate subject sections');
    const chips = await page.locator('#bankSectionIndex [data-bank-section-filter]').evaluateAll(xs => xs.map(x => x.getAttribute('data-bank-section-filter')));
    assert.deepEqual(chips, ['', ...expectedSections], 'subject quick navigation');
    const sectionCounts = await page.evaluate(() => window.__PLACEMENT_QA__.sectionCounts);
    assert.equal(sectionCounts['Coding & DSA'] > 0, true);
    assert.equal(sectionCounts.SQL > 0, true);
    assert.equal(sectionCounts.DBMS > 0, true);
    assert.equal(sectionCounts['Core CS'] > 0, true);
    assert.equal(sectionCounts.Aptitude, 0, 'no aptitude source rows are silently invented');
    assert.equal(sectionCounts['Puzzles & Game Logic'] > 0, true);

    const expectedRounds = [
      'Online Assessment',
      'Paper-Based Coding Round',
      'Technical / Coding Assessment',
      'Technical Interview · DSA / Coding',
      'Technical Interview · Core CS / SQL / DBMS',
      'Practice Bank · Not a confirmed interview round',
      'Round Not Specified · Verify Source'
    ];
    const roundOptions = await page.locator('#filterRound option').evaluateAll(xs => xs.slice(1).map(x => x.value));
    assert.deepEqual(roundOptions, expectedRounds, 'round-first classification');
    const roundChips = await page.locator('#bankSectionIndex [data-bank-round-filter]').evaluateAll(xs => xs.map(x => x.getAttribute('data-bank-round-filter')));
    const roundCounts = await page.evaluate(() => window.__PLACEMENT_QA__.roundCounts);
    assert.deepEqual(roundChips, ['', ...expectedRounds.filter(name => roundCounts[name] > 0)], 'round quick navigation');
    assert.ok(roundCounts['Paper-Based Coding Round'] > 0, 'paper round contains source-backed questions');
    assert.ok(roundCounts['Technical Interview · DSA / Coding'] > 0, 'technical DSA interview questions exist');
    assert.ok(roundCounts['Technical Interview · Core CS / SQL / DBMS'] > 0, 'technical core CS interview questions exist');
    assert.ok(roundCounts['Online Assessment'] > 0, 'online assessment questions exist');

    for (let i = 0; i < loops; i++) {
      for (const view of ['dashboard', 'bank', 'tracker', 'roadmap', 'companies']) {
        await page.locator('[data-view="' + view + '"]').first().click();
        assert.equal(await page.locator('#view-' + view).evaluate(e => e.classList.contains('active')), true, view + ' navigation');
      }
    }

    await page.locator('[data-view="bank"][data-section="SQL"]').click();
    assert.equal(await page.locator('#filterSection').inputValue(), 'SQL');
    assert.ok(await page.locator('#questionList .question-card').count() > 0, 'SQL questions appear');
    await page.locator('[data-view="bank"][data-section="DBMS"]').click();
    assert.equal(await page.locator('#filterSection').inputValue(), 'DBMS');
    assert.ok(await page.locator('#questionList .question-card').count() > 0, 'DBMS questions appear');
    await page.locator('[data-view="bank"][data-section="Coding & DSA"]').click();
    assert.ok(await page.locator('#questionList .question-card').count() > 0, 'coding questions appear');

    await page.locator('[data-view="roadmap"]').click();
    assert.equal(await page.locator('#roadmapList .roadmap-item').count(), 12, '12-step DSA roadmap renders');
    assert.ok(await page.locator('#roadmapList .roadmap-item').first().innerText().then(t => t.includes('Arrays')), 'roadmap starts with arrays');
    await page.locator('[data-view="companies"]').click();
    await page.locator('#companySearch').fill('Infosys');
    assert.ok(await page.locator('#companyGrid .company-card').count() > 0, 'company search returns matching company');
    assert.ok(await page.locator('#companyGrid').innerText().then(t => t.includes('candidate-reported') && t.includes('practice-only')), 'company cards distinguish reported and practice questions');
    await page.locator('#companySearch').fill('');
    await page.locator('[data-view="bank"]').first().click();

    await page.locator('#filterSection').selectOption('');
    await page.locator('#filterRound').selectOption('Paper-Based Coding Round');
    assert.ok(await page.locator('#questionList .question-card').count() > 0, 'paper round questions appear');
    assert.ok(await page.locator('#questionList').innerText().then(t => t.includes('Paper-Based Coding Round')), 'paper round is clearly labelled');
    await page.locator('#clearFiltersBtn').click();
    await page.locator('#globalSearch').fill('Q001');
    const problemCard = page.locator('#card-Q001');
    await problemCard.waitFor({ state: 'visible' });
    await problemCard.locator('[data-solution="Q001"]').click();
    assert.ok(await page.locator('#solution-Q001 .problem-statement').innerText().then(t => t.includes('PROBLEM STATEMENT')), 'LeetCode-style problem statement');
    assert.ok(await page.locator('#solution-Q001 .problem-context').innerText().then(t => t.includes('Technical Interview')), 'problem context identifies interview round');
    await page.locator('#clearFiltersBtn').click();

    await page.locator('#globalSearch').fill('Two Sum');
    assert.ok(await page.locator('#questionList .question-card').count() > 0, 'question search');
    await page.locator('#clearFiltersBtn').click();
    await page.locator('#filterCompany').selectOption('Accenture');
    assert.ok(await page.locator('#questionList .question-card').count() > 0, 'company filter');
    await page.locator('#clearFiltersBtn').click();
    await page.locator('#globalSearch').fill('Q171');
    const sampleCard = page.locator('#card-Q171');
    await sampleCard.locator('[data-solution="Q171"]').click();
    assert.ok(await page.locator('#solution-Q171 .problem-io-card').count() >= 2, 'sample input and output blocks render');
    assert.ok(await page.locator('#solution-Q171 .problem-io-card').nth(0).innerText().then(x => x.includes('[1,2,3,4]')), 'sample input is extracted from the source prompt');
    assert.ok(await page.locator('#solution-Q171 .problem-io-card').nth(1).innerText().then(x => x.includes('[24,12,8,6]')), 'sample output is extracted from the source prompt');
    await page.locator('#clearFiltersBtn').click();

    // Practice attempts update progress immediately and sync to the guest's cloud record.
    await page.locator('#globalSearch').fill('Q001');
    const q001 = page.locator('#card-Q001');
    await q001.waitFor({ state: 'visible' });
    await q001.locator('[data-start-practice="Q001"]').click();
    assert.equal(await q001.locator('[data-status-select="Q001"]').inputValue(), 'In Progress');
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent === 'Saved privately to cloud');
    await page.locator('[data-details="Q001"]').click();
    await page.locator('#note-Q001').fill('Cloud sync QA note');
    await page.locator('[data-save-details="Q001"]').click();
    await q001.locator('[data-complete="Q001"]').click();
    assert.equal(await page.locator('#card-Q001 [data-status-select]').inputValue(), 'Completed');
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent === 'Saved privately to cloud');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent === 'Saved privately to cloud');
    await page.locator('#globalSearch').fill('Q001');
    assert.equal(await page.locator('#card-Q001 [data-status-select]').inputValue(), 'Completed', 'question completion survives reload');
    await page.locator('[data-details="Q001"]').click();
    assert.equal(await page.locator('#note-Q001').inputValue(), 'Cloud sync QA note', 'question notes survive reload');
    await page.locator('[data-view="dashboard"]').click();
    assert.ok((await page.locator('#recentPracticeList').innerText()).includes('Q001'), 'recent practice activity updates');

    // Source tracker checklist is independent from question completion and persists to cloud.
    await page.locator('[data-view="tracker"]').click();
    await page.locator('#trackerSearch').fill('Maximum Product Subarray');
    assert.ok(await page.locator('#trackerList').innerText().then(t => t.includes('Source URL available') && t.includes('Mapped to Q221')), 'source audit shows URL and question mapping separately');
    const trackerCheck = page.locator('#trackerList [data-tracker-check="TRK-001"]');
    await trackerCheck.check();
    assert.equal(await trackerCheck.isChecked(), true);
    await page.waitForFunction(() => document.querySelector('#trackerChecked')?.textContent === '1');
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent === 'Saved privately to cloud');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent === 'Saved privately to cloud');
    await page.locator('[data-view="tracker"]').click();
    await page.locator('#trackerSearch').fill('Maximum Product Subarray');
    assert.equal(await page.locator('#trackerList [data-tracker-check="TRK-001"]').isChecked(), true, 'source checklist survives reload');

    // Every 2026 add-on must have its own keyed solution; incomplete recalls stay explicit.
    const newIds = ['Q332', 'Q333', 'Q334', 'Q335', 'Q336', 'Q337', 'Q338', 'Q339', 'Q340', 'Q341'];
    for (const id of newIds) {
      await page.locator('[data-view="bank"]').first().click();
      await page.locator('#globalSearch').fill(id);
      const card = page.locator('#card-' + id);
      await card.waitFor({ state: 'visible' });
      await card.locator('[data-solution="' + id + '"]').click();
      assert.ok(await page.locator('#solution-' + id + ' .solution-option pre code').count() > 0, id + ' solution code');
      assert.ok(await page.locator('#solution-' + id + ' .problem-statement').count() > 0, id + ' full question');
    }
    await page.locator('#globalSearch').fill('Q342');
    await page.locator('#card-Q342').waitFor({ state: 'visible' });
    await page.locator('[data-solution="Q342"]').click();
    assert.ok(await page.locator('#solution-Q342 .answer-gap').count() > 0, 'partial recall is labelled incomplete, not fabricated');

    // External problem links open their actual destinations and start a tracked attempt.
    await page.locator('#globalSearch').fill('Q161');
    const q161 = page.locator('#card-Q161');
    await q161.waitFor({ state: 'visible' });
    const practiceLinks = q161.locator('.practice-links a[data-practice-link]');
    const targets = await practiceLinks.evaluateAll(links => links.map(link => ({ href: link.href, target: link.target })));
    assert.equal(targets.length, 3, 'three concrete practice links');
    assert.ok(targets.every(link => link.target === '_blank'), 'practice links open separately');
    await page.context().route('https://leetcode.com/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>LeetCode test</title>' }));
    const [tab] = await Promise.all([page.context().waitForEvent('page'), practiceLinks.first().click()]);
    await tab.waitForLoadState('domcontentloaded');
    assert.match(tab.url(), /^https:\/\/leetcode\.com\/problems\//);
    await tab.close();

    // A second browser profile receives a different, empty guest record.
    const secondContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const secondPage = await secondContext.newPage();
    await secondPage.goto(base, { waitUntil: 'domcontentloaded' });
    await secondPage.waitForFunction(() => document.querySelector('#syncStatus')?.textContent === 'Saved privately to cloud');
    const secondGuestId = await secondPage.evaluate(() => localStorage.getItem('placement_os_guest_id_v1'));
    assert.notEqual(secondGuestId, guestId, 'each guest browser profile has a distinct identity');
    assert.equal(await secondPage.locator('#statDone').innerText(), '0', 'guest progress is isolated');
    await secondContext.close();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#menuBtn').click();
    assert.equal(await page.locator('#sidebar').evaluate(e => e.classList.contains('open')), true);
    await page.locator('#sidebar [data-view="companies"]').click();
    assert.equal(await page.locator('#view-companies').evaluate(e => e.classList.contains('active')), true);
    assert.equal(await page.locator('#sidebar').evaluate(e => e.classList.contains('open')), false);

    assert.deepEqual(pageErrors, [], 'page errors');
    assert.deepEqual(consoleErrors, [], 'console errors');
    const actionableFailures = failedRequests.filter(item => item.error !== 'net::ERR_ABORTED');
    assert.deepEqual(actionableFailures, [], 'unexpected failed requests');
    console.log(JSON.stringify({
      status: 'PASS',
      totalQuestions: runtimeQuestionCount,
      sourceChecklist: 184,
      sections: sectionCounts,
      guestCloudSync: 'PASS (mock API contract)',
      guestIsolation: 'PASS',
      practiceAttempts: 'PASS',
      completionAndNotesPersistence: 'PASS',
      sourceChecklistPersistence: 'PASS',
      answerPanels: newIds.length,
      incompletePromptHandling: 'PASS',
      noStudyLogOrManageData: 'PASS',
      mobileNavigation: 'PASS',
      loops,
      pageErrors,
      consoleErrors,
      failedRequests
    }, null, 2));
  } finally {
    await context.close();
    await browser.close();
    if (server) await new Promise(resolve => server.close(resolve));
  }
})().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
