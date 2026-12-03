import { chromium } from 'playwright-core';
import XLSX from 'xlsx';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.CAPTURE_DIR
  ? path.resolve(process.env.CAPTURE_DIR)
  : path.join(scriptDir, '..', 'captures');
const baseUrl = process.env.APP_URL || 'http://127.0.0.1:3000';
fs.mkdirSync(outputDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });

async function loginAs(page, login, password, beforeSubmit) {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await beforeSubmit?.(page);
  await page.locator('input[placeholder*=".demo"]').fill(login);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: /connecter|connexion/i }).click();
  await page.getByRole('complementary').waitFor();
}

async function attributeVacantUnit(page, index) {
  await page.getByRole('button', { name: 'Attribuer', exact: true }).first().click();
  const sheet = page.locator('[data-ui-sheet]');
  await sheet.getByRole('heading', { name: 'Attribuer un logement' }).waitFor();
  await sheet.getByRole('button', { name: 'Nouveau locataire' }).click();
  const suffix = String(index).padStart(2, '0');
  await sheet.getByRole('textbox', { name: 'Nom', exact: true }).fill(`Capture${suffix}`);
  await sheet.getByRole('textbox', { name: 'Prénom', exact: true }).fill('Lot');
  await sheet.getByRole('textbox', { name: 'Téléphone', exact: true }).fill(`07000009${suffix}`);
  await sheet.getByLabel('Numéro de la CNI').fill(`DEMO-CNI-9${suffix}`);
  await sheet.getByRole('button', { name: 'Continuer' }).click();
  await sheet.getByRole('button', { name: 'Continuer' }).click();
  await sheet.getByRole('checkbox').check();
  await sheet.getByRole('button', { name: "Confirmer l'attribution" }).click();
  await page.getByText('Logement attribué', { exact: true }).waitFor();
  await sheet.getByRole('button', { name: 'Fermer' }).first().click();
  await sheet.waitFor({ state: 'hidden' });
}

async function saveCapture(page, name, scale) {
  await page.evaluate(() => document.fonts.ready);
  const font = await page.evaluate(() => {
    const heading = document.querySelector('h1');
    return heading ? getComputedStyle(heading).fontFamily : getComputedStyle(document.body).fontFamily;
  });
  const interLoaded = await page.evaluate(() => document.fonts.check('16px Inter'));
  const output = path.join(outputDir, `${name}@${scale}x.png`);
  await page.screenshot({ path: output, fullPage: true });
  console.log(`${name}@${scale}x · police=${font} · Inter chargé=${interLoaded} · ${output}`);
  return { font, interLoaded };
}

try {
  for (const scale of [1, 2]) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: scale,
    });
    const directorPage = await context.newPage();
    await loginAs(directorPage, 'direction.demo', 'direction2026');
    await directorPage.route('**/src/pages/reports/ReportsPage.tsx*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await route.continue();
    });
    const reportRequest = directorPage.waitForRequest((request) =>
      request.url().includes('/src/pages/reports/ReportsPage.tsx')
    );
    await directorPage.getByRole('button', { name: 'Rapports' }).click();
    await reportRequest;
    await directorPage.waitForTimeout(100);
    await saveCapture(directorPage, 'rapports-chargement', scale);
    await directorPage.getByRole('heading', { name: 'Rapports & sauvegardes' }).waitFor();

    const reportDate = directorPage.locator('input[type="date"]').first();
    await reportDate.fill('2026-10-28');
    await directorPage.getByText('35 000 FCFA', { exact: true }).first().waitFor();
    const dailyTotalText = await directorPage
      .getByText('Total du jour', { exact: true })
      .locator('..')
      .textContent();
    const displayedTotal = Number(dailyTotalText?.match(/([\d ]+)\s*FCFA/)?.[1].replace(/\s/g, ''));
    const rowAmounts = await directorPage.locator('table').first().locator('tbody tr td:last-child').allTextContents();
    const rowTotal = rowAmounts.reduce(
      (sum, text) => sum + Number(text.replace(/[^\d]/g, '')),
      0
    );
    if (displayedTotal !== rowTotal) {
      throw new Error(`Le total de caisse (${displayedTotal}) ne correspond pas aux lignes (${rowTotal}).`);
    }
    const reportFont = await saveCapture(directorPage, 'rapports', scale);
    if (!reportFont.interLoaded) throw new Error('La police Inter ne s’est pas chargée sur Rapports.');
    await saveCapture(directorPage, 'rapports-clair', scale);

    const [excelDownload] = await Promise.all([
      directorPage.waitForEvent('download'),
      directorPage.getByRole('button', { name: 'Excel', exact: true }).first().click(),
    ]);
    const workbook = XLSX.readFile(await excelDownload.path());
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    const excelRows = XLSX.utils.sheet_to_json(worksheet, { header: 1, raw: true });
    const headerRowIndex = excelRows.findIndex((row) => row.includes('Montant (FCFA)'));
    const amountColumn = headerRowIndex < 0
      ? -1
      : excelRows[headerRowIndex].indexOf('Montant (FCFA)');
    const hasNumericAmount = amountColumn >= 0 && excelRows
      .slice(headerRowIndex + 1)
      .some((row) => typeof row[amountColumn] === 'number');
    if (!hasNumericAmount) {
      throw new Error('L’export Excel n’a pas de colonne de montant numérique.');
    }
    console.log(`Export Excel vérifié : Montant (FCFA)=${excelRows[1][amountColumn]} (type numérique).`);

    if (scale === 1) {
      await directorPage.evaluate(() => {
        window.print = () => undefined;
        const nativeSetTimeout = window.setTimeout.bind(window);
        window.setTimeout = (handler, delay, ...args) =>
          delay === 80
            ? nativeSetTimeout(() => undefined, delay)
            : nativeSetTimeout(handler, delay, ...args);
      });
      await directorPage.getByRole('button', { name: 'Imprimer fiche A4' }).click();
      await directorPage.locator('#report-print-daily').waitFor();
      await directorPage.emulateMedia({ media: 'print' });
      const pdfPath = path.join(outputDir, 'fiche-caisse-2026-10-28.pdf');
      await directorPage.pdf({ path: pdfPath, format: 'A4', printBackground: true });
      console.log(`Fiche de caisse A4 créée : ${pdfPath}`);
      await directorPage.emulateMedia({ media: 'screen' });
    }
    await directorPage.locator('main').evaluate((main) => main.scrollTo(0, main.scrollHeight));
    await directorPage.waitForTimeout(200);
    await saveCapture(directorPage, 'rapports-journal-et-sauvegardes', scale);
    await directorPage.getByRole('heading', { name: 'Sauvegarde et restauration locales' }).scrollIntoViewIfNeeded();
    await saveCapture(directorPage, 'sauvegardes-clair', scale);

    await reportDate.fill('2026-10-29');
    await directorPage.getByRole('heading', { name: 'Aucun encaissement' }).waitFor();
    await directorPage.locator('main').evaluate((main) => main.scrollTo(0, 0));
    await saveCapture(directorPage, 'rapports-vide', scale);
    await context.close();

    const reportErrorContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: scale,
    });
    const reportErrorPage = await reportErrorContext.newPage();
    await loginAs(reportErrorPage, 'direction.demo', 'direction2026');
    await reportErrorPage.route('**/src/pages/reports/ReportsPage.tsx*', (route) => route.abort());
    await reportErrorPage.getByRole('button', { name: 'Rapports' }).click();
    await reportErrorPage.getByRole('heading', { name: 'Impossible d’afficher cette page' }).waitFor();
    await saveCapture(reportErrorPage, 'rapports-erreur', scale);
    await reportErrorContext.close();

    const agentContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: scale,
    });
    const agentPage = await agentContext.newPage();
    await loginAs(agentPage, 'agent.bonoua', 'bonoua2026', async (page) => {
      await page.route('**/src/pages/vacancies/VacanciesPage.tsx*', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        await route.continue();
      });
    });
    await agentPage.waitForTimeout(100);
    await saveCapture(agentPage, 'vacants-chargement', scale);
    await agentPage.getByRole('heading', { name: 'Vacants & candidats' }).waitFor();
    const navLabels = await agentPage.locator('aside nav button').allTextContents();
    if (navLabels.length !== 1 || !navLabels[0].includes('Vacants')) {
      throw new Error(`Le rôle Agent voit des fonctions non autorisées : ${navLabels.join(', ')}`);
    }
    const vacanciesFont = await saveCapture(agentPage, 'vacants', scale);
    if (!vacanciesFont.interLoaded) throw new Error('La police Inter ne s’est pas chargée sur Vacants.');
    await saveCapture(agentPage, 'vacants-clair', scale);
    await agentPage.getByRole('heading', { name: 'Demandes et suivi des visites' }).scrollIntoViewIfNeeded();
    await saveCapture(agentPage, 'vacants-suivi-des-visites', scale);
    await saveCapture(agentPage, 'candidats-clair', scale);

    let attributedIndex = 0;
    while (await agentPage.getByRole('button', { name: 'Attribuer', exact: true }).count()) {
      await attributeVacantUnit(agentPage, attributedIndex++);
    }
    await agentPage.getByRole('heading', { name: 'Aucun logement vacant' }).waitFor();
    await agentPage.waitForTimeout(1800);
    await agentPage.locator('main').evaluate((main) => main.scrollTo(0, 0));
    await saveCapture(agentPage, 'vacants-sans-logement-libre', scale);
    await agentPage.reload({ waitUntil: 'networkidle' });
    await agentPage.getByRole('heading', { name: 'Vacants & candidats' }).waitFor();
    await agentPage.waitForTimeout(500);
    await agentPage.locator('main').evaluate((main) => main.scrollTo(0, 0));
    await saveCapture(agentPage, 'vacants-sans-logement-libre', scale);
    await agentContext.close();

    const vacancyErrorContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: scale,
    });
    const vacancyErrorPage = await vacancyErrorContext.newPage();
    await loginAs(vacancyErrorPage, 'agent.bonoua', 'bonoua2026', async (page) => {
      await page.route('**/src/pages/vacancies/VacanciesPage.tsx*', (route) => route.abort());
    });
    await vacancyErrorPage.getByRole('heading', { name: 'Impossible d’afficher cette page' }).waitFor();
    await vacancyErrorPage.waitForTimeout(400);
    await saveCapture(vacancyErrorPage, 'vacants-erreur', scale);
    await vacancyErrorContext.close();
  }

  for (const scale of [1, 2]) {
    const reportContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: scale,
      colorScheme: 'dark',
    });
    const reportPage = await reportContext.newPage();
    await loginAs(reportPage, 'direction.demo', 'direction2026');
    await reportPage.getByRole('button', { name: 'Rapports' }).click();
    await reportPage.getByRole('heading', { name: 'Rapports & sauvegardes' }).waitFor();
    await saveCapture(reportPage, 'rapports-sombre', scale);
    await reportPage.getByRole('heading', { name: 'Sauvegarde et restauration locales' }).scrollIntoViewIfNeeded();
    await saveCapture(reportPage, 'sauvegardes-sombre', scale);
    await reportContext.close();

    const vacancyContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: scale,
      colorScheme: 'dark',
    });
    const vacancyPage = await vacancyContext.newPage();
    await loginAs(vacancyPage, 'agent.bonoua', 'bonoua2026');
    await vacancyPage.getByRole('heading', { name: 'Vacants & candidats' }).waitFor();
    await saveCapture(vacancyPage, 'vacants-sombre', scale);
    await vacancyPage.getByRole('heading', { name: 'Demandes et suivi des visites' }).scrollIntoViewIfNeeded();
    await saveCapture(vacancyPage, 'candidats-sombre', scale);
    await vacancyContext.close();
  }

  const restoreContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const restorePage = await restoreContext.newPage();
  await loginAs(restorePage, 'direction.demo', 'direction2026');
  let pageNavigationsAfterLogin = 0;
  restorePage.on('framenavigated', (frame) => {
    if (frame === restorePage.mainFrame()) pageNavigationsAfterLogin += 1;
  });
  await restorePage.getByRole('button', { name: 'Rapports' }).click();
  await restorePage.getByRole('heading', { name: 'Rapports & sauvegardes' }).waitFor();
  const [backupDownload] = await Promise.all([
    restorePage.waitForEvent('download'),
    restorePage.getByRole('button', { name: 'Télécharger une sauvegarde' }).click(),
  ]);
  const backupPath = await backupDownload.path();
  if (!backupPath) throw new Error('Le téléchargement de sauvegarde n’a produit aucun fichier.');
  await restorePage.getByRole('button', { name: 'Vacants' }).click();
  await restorePage.getByRole('heading', { name: 'Vacants & candidats' }).waitFor();
  await attributeVacantUnit(restorePage, 99);
  await restorePage.getByText(/5 logements vacants/).waitFor();
  await restorePage.getByRole('button', { name: 'Rapports' }).click();
  await restorePage.getByRole('heading', { name: 'Rapports & sauvegardes' }).waitFor();
  await restorePage.locator('input[type="file"]').setInputFiles(backupPath);
  await restorePage.getByRole('button', { name: 'Restaurer la sauvegarde' }).click();
  await restorePage.getByText('Sauvegarde restaurée ; tous les écrans ont été actualisés sans rechargement.').waitFor();
  await restorePage.getByRole('button', { name: 'Vacants' }).click();
  await restorePage.getByRole('heading', { name: 'Vacants & candidats' }).waitFor();
  await restorePage.getByText(/6 logements vacants/).waitFor();
  if (pageNavigationsAfterLogin !== 0) {
    throw new Error(`La restauration a provoqué ${pageNavigationsAfterLogin} navigation(s) de page.`);
  }
  console.log('Restauration vérifiée : les logements sont revenus à l’état sauvegardé sans rechargement.');
  await restoreContext.close();
} finally {
  await browser.close();
}
