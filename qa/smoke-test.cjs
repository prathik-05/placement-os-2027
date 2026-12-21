'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const file = path.join(root, 'index.html');
const base = process.env.BASE_URL || 'http://127.0.0.1:4173';
const loops = Math.max(1, Number.parseInt(process.env.LOOP_CYCLES || '5', 10));
const expected = 342;

(async () => {
  assert.ok(fs.existsSync(file), 'index.html is missing');
  let server = null;
  if (!process.env.BASE_URL) {
    server = http.createServer((req, res) => {
      const route = new URL(req.url, base).pathname;
      if (route === '/favicon.ico') return res.writeHead(204).end();
      if (route !== '/' && route !== '/index.html') return res.writeHead(404).end();
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    await new Promise(resolve => server.listen(4173, '127.0.0.1', resolve));
  }

  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 950 } });
  const page = await context.newPage();
  const pageErrors = [], consoleErrors = [], failedRequests = [];
  page.on('pageerror', e => pageErrors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('requestfailed', r => failedRequests.push(r.url()));

  try {
    const response = await page.goto(base, { waitUntil: 'networkidle', timeout: 60000 });
    assert.equal(response.status(), 200);
    assert.equal(await page.title(), 'Placement OS — 2027 Company Coding Intelligence');
    const total = Number((await page.locator('#statTotal').innerText()).trim());
    assert.equal(total, expected, 'question bank count');
    const views = ['bank', 'tracker', 'companies', 'analytics', 'studylog', 'trends', 'dashboard'];
    for (let i = 0; i < loops; i++) {
      for (const view of views) {
        await page.locator('[data-view="' + view + '"]').first().click();
        assert.equal(await page.locator('#view-' + view).evaluate(e => e.classList.contains('active')), true);
      }
    }

    await page.locator('[data-view="bank"]').first().click();
    await page.locator('#globalSearch').fill('Two Sum');
    assert.ok(await page.locator('#questionList .question-card').count() > 0, 'search');
    await page.locator('#clearFiltersBtn').click();
    await page.locator('#filterCompany').selectOption('Accenture');
    assert.ok(await page.locator('#questionList .question-card').count() > 0, 'company filter');
    await page.locator('#clearFiltersBtn').click();

    const expectedSections = ['Coding & DSA', 'DBMS & SQL', 'Core CS & Technical', 'Aptitude & Puzzles'];
    const selectSections = await page.locator('#filterSection option').evaluateAll(xs => xs.slice(1).map(x => x.value));
    assert.deepEqual(selectSections, expectedSections, 'subject section order');
    const sectionOrderValid = await page.evaluate(() => {
      const rows = getFiltered().map(questionSection);
      const rank = name => BANK_SECTIONS.findIndex(section => section.name === name);
      return rows.every((name, index) => index === 0 || rank(rows[index - 1]) <= rank(name));
    });
    assert.equal(sectionOrderValid, true, 'questions stay in subject section order');
    const sectionChips = await page.locator('#bankSectionIndex [data-bank-section-filter]').evaluateAll(xs => xs.map(x => x.getAttribute('data-bank-section-filter')));
    assert.deepEqual(sectionChips, ['', ...expectedSections], 'quick section navigation');
    await page.locator('#bankSectionIndex [data-bank-section-filter="DBMS & SQL"]').click();
    const sqlCards = page.locator('#questionList .question-card');
    assert.ok(await sqlCards.count() > 0, 'DBMS / SQL section filter');
    assert.equal(await sqlCards.first().getAttribute('data-subject-section'), 'DBMS & SQL');
    await page.locator('#globalSearch').fill('Q340');
    const firstCard = page.locator('#card-Q340');
    await firstCard.waitFor({ state: 'visible' });
    assert.equal(await firstCard.getAttribute('data-subject-section'), 'DBMS & SQL');
    const questionBlock = firstCard.locator('.question-statement');
    const answerPanel = firstCard.locator('.solution-panel');
    assert.ok(await questionBlock.count(), 'question shown before answer');
    const orderInCard = await firstCard.evaluate(card => {
      const question = card.querySelector('.question-statement');
      const answer = card.querySelector('.solution-panel');
      return !!question && !!answer && !!(question.compareDocumentPosition(answer) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    assert.equal(orderInCard, true, 'question precedes algorithm panel');
    await firstCard.locator('[data-solution]').click();
    const steps = (await answerPanel.innerText()).toLowerCase();
    assert.ok(steps.indexOf('step 1') >= 0, 'understanding step');
    assert.ok(steps.indexOf('step 2 · algorithm / approach') > steps.indexOf('step 1'), 'algorithm follows question');
    assert.ok(steps.indexOf('step 3 · code') > steps.indexOf('step 2 · algorithm / approach'), 'code follows algorithm');
    assert.ok(steps.indexOf('step 4 · complexity') > steps.indexOf('step 3 · code'), 'complexity follows code');
    await page.locator('#clearFiltersBtn').click();

    const status = page.locator('#questionList [data-status-select]').first();
    const qid = await status.getAttribute('data-status-select');
    await status.selectOption('Completed');
    await page.locator('[data-details="' + qid + '"]').first().click();
    await page.locator('#note-' + qid).fill('Automated release QA note');
    await page.locator('[data-save-details="' + qid + '"]').click();
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('[data-view="bank"]').first().click();
    assert.equal(await page.locator('#questionList [data-status-select="' + qid + '"]').inputValue(), 'Completed');
    await page.locator('[data-details="' + qid + '"]').first().click();
    assert.equal(await page.locator('#note-' + qid).inputValue(), 'Automated release QA note');

    const newIds = ['Q332', 'Q333', 'Q334', 'Q335', 'Q336', 'Q337', 'Q338', 'Q339', 'Q340', 'Q341'];
    for (const id of newIds) {
      await page.locator('#globalSearch').fill(id);
      const card = page.locator('#card-' + id);
      await card.waitFor({ state: 'visible' });
      await card.locator('[data-solution="' + id + '"]').click();
      assert.ok(await page.locator('#solution-' + id + ' .solution-option pre code').count() > 0, id + ' solution');
    }

    await page.locator('#globalSearch').fill('Q342');
    await page.locator('#card-Q342').waitFor({ state: 'visible' });
    await page.locator('[data-solution="Q342"]').click();
    assert.ok(await page.locator('#solution-Q342 .answer-intuition').count() > 0, 'partial recall caveat');
    await page.locator('[data-view="tracker"]').first().click();
    await page.locator('#trackerSearch').fill('Maximum Product Subarray');
    assert.ok(await page.locator('#trackerList .tracker-card').count() > 0, 'tracker search');
    const open = page.locator('#trackerList [data-openq]').first();
    const openId = await open.getAttribute('data-openq');
    await open.click();
    await page.locator('[data-solution="' + openId + '"]').first().click();
    assert.equal(await page.locator('#solution-' + openId).evaluate(e => !e.classList.contains('hidden')), true);

    await page.locator('[data-view="studylog"]').first().click();
    await page.locator('#logQuestion').selectOption({ index: 1 });
    await page.locator('#logDuration').fill('33');
    await page.locator('#logOutcome').selectOption('Need revision');
    await page.locator('#logNotes').fill('Automated QA session');
    await page.locator('#logForm button[type="submit"]').click();
    assert.ok(await page.locator('#logTable tr').count() >= 2, 'study log submit');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#exportBtn').click()
    ]);
    const backup = path.join(os.tmpdir(), download.suggestedFilename());
    await download.saveAs(backup);
    assert.ok(JSON.parse(fs.readFileSync(backup, 'utf8')).state, 'backup JSON');
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#importFile').setInputFiles(backup);
    await page.waitForTimeout(250);
    assert.ok(await page.locator('#statDone').innerText(), 'import backup');
    fs.unlinkSync(backup);

    // Practice links must navigate away from Placement OS to the selected platform.
    await page.locator('[data-view="bank"]').first().click();
    await page.locator('#globalSearch').fill('Q161');
    const q161 = page.locator('#card-Q161');
    await q161.waitFor({ state: 'visible' });
    const practiceLinks = q161.locator('.practice-links a[data-practice-link]');
    const practiceTargets = await practiceLinks.evaluateAll(links => links.map(link => ({
      href: link.href,
      target: link.target
    })));
    assert.equal(practiceTargets.length, 3, 'direct problem + LeetCode and GFG searches');
    assert.ok(practiceTargets.every(link => link.target === '_self'), 'practice links use current-tab navigation');
    assert.match(practiceTargets[0].href, /^https:\/\/leetcode\.com\/problems\/kth-largest-element-in-an-array\//);
    assert.match(practiceTargets[1].href, /^https:\/\/leetcode\.com\/problemset\/\?search=/);
    assert.match(practiceTargets[2].href, /^https:\/\/www\.geeksforgeeks\.org\/\?s=/);
    assert.equal(new URL(practiceTargets[1].href).searchParams.get('search'), 'Heap Quickselect kth largest', 'LeetCode query uses the short topic label');
    assert.equal(new URL(practiceTargets[2].href).searchParams.get('s'), 'Heap Quickselect kth largest', 'GFG query uses the short topic label');

    await page.route('https://leetcode.com/**', route => route.fulfill({
      status: 200, contentType: 'text/html', body: '<title>LeetCode destination test</title>'
    }));
    await Promise.all([
      page.waitForURL(url => url.hostname === 'leetcode.com', { timeout: 15000 }),
      practiceLinks.nth(0).click()
    ]);
    assert.match(page.url(), /^https:\/\/leetcode\.com\/problems\//, 'LeetCode link navigates away from the app');

    await page.goto(base, { waitUntil: 'networkidle' });
    await page.locator('[data-view="bank"]').first().click();
    await page.locator('#globalSearch').fill('Q161');
    const gfgLink = page.locator('#card-Q161 .practice-links a[data-practice-link]').nth(2);
    await gfgLink.waitFor({ state: 'visible' });
    await page.route('https://www.geeksforgeeks.org/**', route => route.fulfill({
      status: 200, contentType: 'text/html', body: '<title>GeeksforGeeks destination test</title>'
    }));
    await Promise.all([
      page.waitForURL(url => url.hostname === 'www.geeksforgeeks.org', { timeout: 15000 }),
      gfgLink.click()
    ]);
    assert.match(page.url(), /^https:\/\/www\.geeksforgeeks\.org\//, 'GFG link navigates away from the app');

    await page.goto(base, { waitUntil: 'networkidle' });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#menuBtn').click();
    assert.equal(await page.locator('#sidebar').evaluate(e => e.classList.contains('open')), true);
    await page.locator('#sidebar [data-view="companies"]').click();
    assert.equal(await page.locator('#view-companies').evaluate(e => e.classList.contains('active')), true);
    assert.equal(await page.locator('#sidebar').evaluate(e => e.classList.contains('open')), false);

    assert.deepEqual(pageErrors, [], 'page errors');
    assert.deepEqual(consoleErrors, [], 'console errors');
    assert.deepEqual(failedRequests, [], 'failed requests');
    console.log(JSON.stringify({
      status: 'PASS', totalQuestions: total, loops: loops, viewsPerLoop: views.length,
      newQuestionSolutions: newIds.length, search: 'PASS', companyFilter: 'PASS',
      localPersistence: 'PASS', tracker: 'PASS', studyLog: 'PASS', backupExportImport: 'PASS',
      mobileNavigation: 'PASS', pageErrors, consoleErrors, failedRequests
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
