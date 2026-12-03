import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.CAPTURE_DIR
  ? path.resolve(process.env.CAPTURE_DIR)
  : path.join(scriptDir, '..', 'captures', 'print-documents');
const baseUrl = process.env.APP_URL || 'http://127.0.0.1:3000';
const pdftoppm = process.env.PDFTOPPM || 'pdftoppm';
const pdftotext = process.env.PDFTOTEXT || 'pdftotext';

await fs.mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  colorScheme: 'light',
});
const page = await context.newPage();
const results = [];

async function login() {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByLabel('Identifiant').fill('direction.demo');
  await page.locator('input[type="password"]').fill('direction2026');
  await page.getByRole('button', { name: /connecter|connexion/i }).click();
  await page.locator('aside nav').waitFor();
}

async function reset() {
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  await page.locator('aside nav').waitFor();
}

async function go(label) {
  await page.locator('aside nav').getByRole('button', { name: label, exact: false }).click();
  await page.locator('main .rentila-page').waitFor({ state: 'visible' });
}

function readPdfText(pdfPath) {
  return execFileSync(pdftotext, ['-layout', '-enc', 'UTF-8', pdfPath, '-'], {
    encoding: 'utf8',
  });
}

function rasterize(pdfPath, name) {
  const prefix = path.join(outputDir, `${name}-page`);
  execFileSync(pdftoppm, ['-png', '-r', '110', '-f', '1', '-l', '1', pdfPath, prefix]);
  return `${prefix}-1.png`;
}

function readPgm(pgmPath) {
  const buffer = fsSync.readFileSync(pgmPath);
  let position = 0;

  const readToken = () => {
    while (position < buffer.length) {
      const byte = buffer[position];
      if (byte === 35) {
        while (position < buffer.length && buffer[position] !== 10) position += 1;
      } else if (byte === 32 || byte === 9 || byte === 10 || byte === 13) {
        position += 1;
      } else {
        break;
      }
    }
    const start = position;
    while (position < buffer.length) {
      const byte = buffer[position];
      if (byte === 32 || byte === 9 || byte === 10 || byte === 13) break;
      position += 1;
    }
    return buffer.toString('ascii', start, position);
  };

  const magic = readToken();
  const width = Number(readToken());
  const height = Number(readToken());
  const maxValue = Number(readToken());
  if (magic !== 'P5' || !width || !height || !maxValue) {
    throw new Error(`PGM invalide : ${pgmPath}`);
  }
  if (buffer[position] === 13) {
    position += 1;
    if (buffer[position] === 10) position += 1;
  } else {
    position += 1;
  }
  return { width, height, maxValue, data: buffer.subarray(position) };
}

function measureInk(pdfPath, name) {
  const prefix = path.join(outputDir, `${name}-ink`);
  execFileSync(pdftoppm, ['-gray', '-r', '72', '-f', '1', '-l', '1', pdfPath, prefix]);
  const { width, height, maxValue, data } = readPgm(`${prefix}-1.pgm`);
  const threshold = maxValue * 0.96;
  const bands = [0, 0, 0];
  let ink = 0;

  for (let y = 0; y < height; y += 1) {
    const band = Math.min(2, Math.floor((y * 3) / height));
    for (let x = 0; x < width; x += 1) {
      if (data[y * width + x] < threshold) {
        ink += 1;
        bands[band] += 1;
      }
    }
  }

  const total = width * height;
  const bandHeight = height / 3;
  const bandRatios = bands.map((count) => count / (width * bandHeight));
  return {
    ratio: ink / total,
    bandRatios,
    inkedBands: bandRatios.filter((ratio) => ratio > 0.0005).length,
  };
}

async function generatePdf(name, expectedTexts) {
  await page.evaluate(() => document.fonts.ready);
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(150);
  const pdfPath = path.join(outputDir, `${name}.pdf`);
  await page.pdf({ path: pdfPath, format: 'A4', printBackground: true });
  await page.emulateMedia({ media: 'screen' });

  const text = readPdfText(pdfPath);
  const image = rasterize(pdfPath, name);
  const ink = measureInk(pdfPath, name);
  const compact = text.replace(/\s+/g, ' ').trim();
  const missing = expectedTexts.filter(
    (expected) =>
      !compact.toLocaleLowerCase('fr-FR').includes(expected.toLocaleLowerCase('fr-FR'))
  );
  const hasText = compact.length > 0;
  const visible = ink.ratio > 0.002 && ink.inkedBands >= 1;
  const textOk = hasText && missing.length === 0;
  const ok = visible && textOk;
  const result = {
    name,
    pdf: pdfPath,
    image,
    expectedTexts,
    missing,
    textLength: compact.length,
    inkRatio: ink.ratio,
    inkedBands: ink.inkedBands,
    ok,
    excerpt: compact.slice(0, 220),
  };
  results.push(result);
  console.log(
    `${name}: ${ok ? 'OK' : 'VIDE/INCOMPLET'} · texte=${compact.length} · encre=${(ink.ratio * 100).toFixed(2)}% · bandes=${ink.inkedBands}/3 · ${pdfPath} · ${image}`
  );
  console.log(`  extrait: ${result.excerpt || '(aucun texte extractible)'}`);
  return { ...result, ok };
}

async function runDocument(name, expectedTexts, action) {
  await reset();
  try {
    await action();
    return await generatePdf(name, expectedTexts);
  } catch (error) {
    const failure = {
      name,
      pdf: null,
      image: null,
      expectedTexts,
      missing: expectedTexts,
      textLength: 0,
      inkRatio: 0,
      inkedBands: 0,
      ok: false,
      excerpt: '',
      error: error instanceof Error ? error.message : String(error),
    };
    results.push(failure);
    console.error(`${name}: ÉCHEC · ${failure.error}`);
    return failure;
  }
}

try {
  await login();

  await runDocument('quittance', ['QUITTANCE DE LOYER', 'Reçu de'], async () => {
    await go('Loyers');
    await page.getByRole('button', { name: 'Quittances' }).click();
    await page.getByRole('button', { name: 'Voir', exact: true }).first().click();
    await page.getByText('QUITTANCE DE LOYER').first().waitFor();
  });

  await runDocument(
    'releve-proprietaire',
    ['Relevé de gestion locative', 'Propriétaire bailleur'],
    async () => {
      await go('Versements');
      await page.getByRole('button', { name: 'Relevé', exact: true }).first().click();
      await page.getByText('Relevé de gestion locative').first().waitFor();
    }
  );

  await runDocument(
    'courrier-impaye',
    ['SOMMATION DE PAYER', 'Montant total en principal'],
    async () => {
      await go('Impayés');
      const follow = page.getByRole('button', { name: 'Suivre le dossier' }).first();
      if ((await follow.count()) === 0) {
        await page.getByRole('button', { name: 'Ouvrir un dossier' }).click();
        await page
          .getByLabel('Sélectionner le bail / locataire concerné')
          .selectOption({ index: 1 });
        await page.getByRole('button', { name: 'Ouvrir le dossier' }).click();
      }
      await page.getByRole('button', { name: 'Suivre le dossier' }).first().click();
      await page.getByText('Courriers administratifs pré-remplis').waitFor();
      await page.getByRole('button', { name: 'Sommation A4' }).click();
      await page.getByText('SOMMATION DE PAYER SOUS TOUTES RÉSERVES').first().waitFor();
    }
  );

  await runDocument(
    'fiche-caisse',
    ['RAMIA GROUP SARLU', 'Fiche de caisse journalière', 'Total du jour', 'TOTAL GÉNÉRAL'],
    async () => {
      await go('Rapports');
      await page.locator('input[type="date"]').first().fill('2026-10-28');
      await page.getByText('Total du jour', { exact: true }).waitFor();
      await page.evaluate(() => {
        window.print = () => undefined;
        const nativeSetTimeout = window.setTimeout.bind(window);
        window.setTimeout = (handler, delay, ...args) =>
          delay === 80
            ? nativeSetTimeout(() => undefined, delay)
            : nativeSetTimeout(handler, delay, ...args);
      });
      await page.getByRole('button', { name: 'Imprimer fiche A4' }).click();
      await page.locator('#report-print-daily').waitFor();
    }
  );

  await runDocument(
    'liste-exportee',
    ['RAMIA GROUP SARLU', 'Propriétaires', 'Nom', 'Téléphone'],
    async () => {
      await go('Rapports');
      await page.evaluate(() => {
        window.print = () => undefined;
        const nativeSetTimeout = window.setTimeout.bind(window);
        window.setTimeout = (handler, delay, ...args) =>
          delay === 80
            ? nativeSetTimeout(() => undefined, delay)
            : nativeSetTimeout(handler, delay, ...args);
      });
      await page.getByRole('button', { name: 'PDF / Imprimer' }).first().click();
      await page.locator('#report-print-owners').waitFor();
    }
  );

  const failed = results.filter((result) => !result.ok);
  console.log(
    `\nRésultat impression : ${results.length - failed.length}/${results.length} documents avec texte attendu.`
  );
  if (failed.length > 0) {
    console.error(
      `Documents vides ou incomplets : ${failed.map((result) => result.name).join(', ')}`
    );
    process.exitCode = 1;
  }
  assert.equal(failed.length, 0, 'Tous les PDF imprimables doivent contenir leur texte attendu.');
} finally {
  await context.close();
  await browser.close();
}
