/**
 * Captures Playwright (deviceScaleFactor 1 et 2) — dashboard + loyers.
 * Prérequis : vite sur http://127.0.0.1:5173
 */
import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '..', 'captures');
fs.mkdirSync(outDir, { recursive: true });
const BASE = process.env.APP_URL || 'http://127.0.0.1:5173';

async function prepare(page) {
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByPlaceholder(/direction\.demo/i).fill('direction.demo');
  await page.locator('input[type="password"]').fill('direction2026');
  await page.getByRole('button', { name: /connecter|connexion/i }).click();
  await page.waitForTimeout(1000);
}

async function capture(page, name, scale) {
  const file = path.join(outDir, `${name}@${scale}x.png`);
  await page.screenshot({ path: file, fullPage: true });
  const font = await page.evaluate(() => {
    const el = document.querySelector('h1, .rentila-title') || document.body;
    return getComputedStyle(el).fontFamily;
  });
  console.log(`OK ${name}@${scale}x · font: ${font}`);
}

async function runScale(scale) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: scale,
  });
  const page = await context.newPage();
  await prepare(page);
  await capture(page, 'dashboard', scale);

  await page.getByRole('button', { name: /^Loyers$/i }).click().catch(async () => {
    await page.getByText('Loyers', { exact: true }).click();
  });
  await page.waitForTimeout(800);
  await capture(page, 'rents-mois', scale);

  await page.getByRole('button', { name: /Grille/i }).click();
  await page.waitForTimeout(400);
  await capture(page, 'rents-heatmap', scale);

  await page.getByRole('button', { name: /Quittances/i }).click();
  await page.waitForTimeout(400);
  await capture(page, 'rents-quittances', scale);

  await page.getByRole('button', { name: /^Versements$/i }).click();
  await page.waitForTimeout(800);
  await capture(page, 'versements', scale);

  await page.getByRole('button', { name: /^Travaux$/i }).click();
  await page.waitForTimeout(600);
  await capture(page, 'travaux', scale);

  await browser.close();
}

for (const scale of [1, 2]) {
  await runScale(scale);
}
console.log('Captures dans', outDir);
