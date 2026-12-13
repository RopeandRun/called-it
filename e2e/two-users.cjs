// Two people, the real Supabase backend, the exported web build:
// create a group, join, vote, pitch, lock, reveal, then both delete their data.
// Run: npx expo export -p web && node scripts/serve-dist.mjs dist 8081 & node e2e/two-users.cjs
// Screenshots go to e2e/shots/.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE_URL || 'http://localhost:8081';
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

function step(name) {
  console.log(`- ${name}`);
}
async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}
async function person(browser) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  return { ctx, page, errors };
}
async function enter(page, { mode, name, code, groupName }) {
  await page.goto(`${BASE}/welcome`);
  if (mode === 'create') await page.getByRole('tab', { name: 'Create a group' }).click();
  await page.getByLabel('Your name').fill(name);
  if (code) await page.getByLabel('Group code').fill(code);
  if (groupName) await page.getByLabel('Group name').fill(groupName);
  await page.getByRole('checkbox').click();
  await page.getByRole('button', { name: mode === 'create' ? 'Create the group' : 'Join' }).click();
  await page.getByText(/voted$/).first().waitFor({ timeout: 15000 });
}
const tab = (page, name) => page.getByRole('tab', { name: new RegExp(name, 'i') }).or(page.getByRole('link', { name: new RegExp(name, 'i') })).first().click();

(async () => {
  const browser = await chromium.launch();
  const A = await person(browser);
  const B = await person(browser);
  try {
    step('host creates a group');
    await enter(A.page, { mode: 'create', name: 'Host Test', groupName: 'E2E Test' });
    await shot(A.page, '01-host-theories');
    await tab(A.page, 'Crew');
    const codeText = await A.page.getByText(/code [A-Z0-9]{6}/).first().innerText();
    const code = codeText.match(/code ([A-Z0-9]{6})/)[1];
    console.log(`  group code ${code}`);

    step('friend joins with the code');
    await enter(B.page, { mode: 'join', name: 'Player B', code });

    step('both vote on "Old Man Steve already lived through Doomsday"');
    await B.page.getByRole('radio', { name: 'Buying it' }).first().click();
    await A.page.goto(`${BASE}/theories`);
    await A.page.getByRole('radio', { name: 'Not buying it' }).first().click();
    await B.page.waitForTimeout(800);
    await shot(B.page, '02-player-voted');

    step('friend pitches a theory');
    await B.page.getByRole('button', { name: 'Crew theories' }).click();
    await B.page.getByLabel('Your theory').fill('Doom sits on a throne of shields');
    await B.page.getByRole('button', { name: 'Pitch it' }).click();
    await B.page.getByText('Pitched by you').waitFor();
    await shot(B.page, '03-pitch');

    step('before lock, the host sees counts but not the vote');
    await tab(A.page, 'Crew');
    await A.page.getByText('Player B').waitFor();
    await A.page.getByText('1 / 33 voted').first().waitFor({ timeout: 10000 });
    await shot(A.page, '04-crew-before-lock');
    await tab(A.page, 'Theories');
    if (await A.page.getByText(/Crew: \d+ buying/).count()) throw new Error('split visible before lock');

    step('host forces the lock');
    await tab(A.page, 'Host');
    await A.page.getByRole('button', { name: 'Force locked' }).click();
    await B.page.getByText('Votes locked').first().waitFor({ timeout: 15000 });
    await B.page.getByRole('button', { name: 'All' }).click();
    await B.page.getByText('Crew: 1 buying · 1 not').first().waitFor({ timeout: 15000 });
    await shot(B.page, '05-locked-split');

    step('host marks it Confirmed and reveals; friend gets the pop-up');
    const row = A.page.getByText('Old Man Steve already lived through Doomsday').locator('xpath=ancestor::div[.//*[text()="Reveal"]][1]');
    await row.getByRole('radio', { name: 'Confirmed' }).click();
    await A.page.waitForTimeout(800);
    await row.getByRole('button', { name: 'Reveal' }).click();
    await B.page.getByText('THE THEORY').waitFor({ timeout: 15000 });
    await B.page.getByText('Player B', { exact: true }).waitFor();
    await shot(B.page, '06-reveal-popup');
    await B.page.getByText('Tap to close').click();
    await B.page.getByText('You called it').first().waitFor();
    await shot(B.page, '07-called-it');

    step('leaderboard and titles');
    await tab(B.page, 'Crew');
    await B.page.getByText('Who called it').waitFor();
    await B.page.getByText('The Prophet').waitFor();
    await shot(B.page, '08-leaderboard');

    step('both delete their data');
    for (const P of [B, A]) {
      await P.page.goto(`${BASE}/settings`);
      await P.page.getByRole('button', { name: 'Delete my data' }).click();
      await P.page.getByText('Join a group').waitFor({ timeout: 15000 });
    }
    await shot(A.page, '09-back-to-welcome');

    const errs = [...A.errors, ...B.errors];
    if (errs.length) console.log('page errors:', errs);
    console.log('PASS: two-user flow');
  } catch (e) {
    await shot(A.page, 'fail-host').catch(() => {});
    await shot(B.page, 'fail-player').catch(() => {});
    console.error('FAIL:', e.message);
    console.error('page errors:', [...A.errors, ...B.errors]);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
