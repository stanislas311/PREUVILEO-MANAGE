import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.join(scriptDir, '..', 'captures', 'ui-audit');
const baseUrl = process.env.APP_URL || 'http://127.0.0.1:3000';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const audit = [];

await fs.mkdir(outputDir, { recursive: true });

async function capture(page, screen, theme, scale = 1) {
  await page.evaluate(() => document.fonts.ready);
  const metadata = await page.evaluate(() => ({
    dark: document.documentElement.classList.contains('dark'),
    font: getComputedStyle(document.body).fontFamily,
    heading: document.querySelector('main h1, body > div h1')?.textContent?.trim() ?? '',
    bodyText: document.body.innerText.slice(0, 1200),
    viewport: { width: innerWidth, height: innerHeight },
    deviceScaleFactor: devicePixelRatio,
  }));
  if (metadata.dark !== (theme === 'sombre')) {
    throw new Error(`Thème attendu ${theme} non appliqué sur ${screen}.`);
  }
  if (metadata.viewport.width !== 1440 || metadata.viewport.height !== 900) {
    throw new Error(`Viewport inattendu sur ${screen}: ${JSON.stringify(metadata.viewport)}.`);
  }
  if (metadata.deviceScaleFactor !== scale) {
    throw new Error(`deviceScaleFactor inattendu sur ${screen}: ${metadata.deviceScaleFactor}.`);
  }
  const scaleSuffix = scale === 1 ? '' : `-${scale}x`;
  const file = path.join(outputDir, `${screen}-${theme}${scaleSuffix}.png`);
  await page.screenshot({ path: file, fullPage: false, animations: 'disabled' });
  audit.push({ screen, theme, file, ...metadata });
  console.log(`${screen}-${theme}: ${metadata.heading || '(sans titre h1)'} · ${metadata.font}`);
}

async function login(page) {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByLabel('Identifiant').fill('direction.demo');
  await page.locator('input[type="password"]').fill('direction2026');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByRole('button', { name: 'Tableau de bord' }).waitFor();
  await page.getByRole('status').waitFor({ state: 'hidden', timeout: 30000 });
}

async function navigate(page, label) {
  await page.locator('aside nav').getByRole('button', { name: label, exact: false }).click();
  await page.getByRole('status').waitFor({ state: 'hidden', timeout: 30000 });
}

async function captureTheme(theme) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: theme === 'sombre' ? 'dark' : 'light',
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => {
    throw new Error(`Erreur de page (${theme}): ${error.message}`);
  });

  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await capture(page, 'connexion', theme);
  await page.getByLabel('Identifiant').fill('direction.demo');
  await page.locator('input[type="password"]').fill('direction2026');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.getByRole('button', { name: 'Tableau de bord' }).waitFor();
  await page.getByRole('status').waitFor({ state: 'hidden', timeout: 30000 });

  await capture(page, 'tableau-de-bord', theme);
  await navigate(page, 'Propriétaires');
  await capture(page, 'proprietaires', theme);
  await page.locator('main .grid button').first().click();
  await page.getByRole('button', { name: /^Logements \(/ }).waitFor();
  await capture(page, 'detail-propriete', theme);

  await navigate(page, 'Locataires');
  await capture(page, 'locataires', theme);
  await page.getByRole('row').filter({ has: page.getByRole('button', { name: 'Dossier' }) }).first()
    .getByRole('button', { name: 'Dossier' }).click();
  await page.getByText('Caution entrée', { exact: false }).waitFor();
  await capture(page, 'dossier-locataire', theme);

  await navigate(page, 'Loyers');
  await capture(page, 'loyers', theme);
  await page.getByRole('button', { name: 'Quittances' }).click();
  await page.waitForTimeout(250);
  await capture(page, 'quittances', theme);

  for (const [label, name] of [
    ['Versements', 'versements'],
    ['Impayés', 'impayes'],
    ['Travaux', 'travaux'],
    ['Vacants', 'vacants-candidats'],
    ['Rapports', 'rapports'],
    ['Administration', 'administration'],
    ['Paramètres', 'parametres'],
  ]) {
    await navigate(page, label);
    await capture(page, name, theme);
  }

  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await navigate(page, 'Tableau de bord');
  await page.locator('header button').last().click();
  await page.getByRole('button', { name: 'Verrouiller' }).click();
  await page.getByRole('heading', { name: 'Session verrouillée' }).waitFor();
  await capture(page, 'session-verrouillee', theme);

  await context.close();
}

async function captureHighDpiScreens(theme) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: theme === 'sombre' ? 'dark' : 'light',
  });
  const page = await context.newPage();
  await login(page);

  for (const [label, name] of [
    ['Rapports', 'rapports'],
    ['Paramètres', 'sauvegardes'],
    ['Vacants', 'vacants-candidats'],
  ]) {
    await navigate(page, label);
    await capture(page, name, theme, 2);
  }

  await context.close();
}

try {
  for (const theme of ['clair', 'sombre']) {
    await captureTheme(theme);
    await captureHighDpiScreens(theme);
  }
  if (audit.length !== 38) {
    throw new Error(`38 captures étaient attendues, ${audit.length} ont été produites.`);
  }
  await fs.writeFile(
    path.join(outputDir, 'audit-summary.json'),
    `${JSON.stringify(audit, null, 2)}\n`
  );
  console.log(`Audit visuel terminé : ${audit.length} captures en 1440×900 (1x et pages ciblées 2x).`);
} finally {
  await browser.close();
}
