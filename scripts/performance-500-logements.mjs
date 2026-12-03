import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const baseUrl = process.env.APP_URL || 'http://127.0.0.1:3000';
const storageKey = 'preuvileo_state_v4';
const unitCount = 500;
const propertyId = 10;
const browser = await chromium.launch({ channel: 'chrome', headless: true });

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByLabel('Identifiant').fill('direction.demo');
  await page.locator('input[type="password"]').fill('direction2026');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.locator('aside nav').waitFor();

  const fixture = await page.evaluate(({ key, count, propertyId: targetPropertyId }) => {
    const state = JSON.parse(localStorage.getItem(key) || 'null');
    const template = state?.logements?.find((unit) => unit.proprieteId === targetPropertyId);
    if (!template || !state.proprietes.some((property) => property.id === targetPropertyId)) {
      throw new Error('Données de démonstration insuffisantes pour le benchmark.');
    }

    state.logements = Array.from({ length: count }, (_, index) => {
      const code = `QA-${String(index + 1).padStart(3, '0')}`;
      return {
        ...template,
        id: 10000 + index,
        code,
        designation: code,
        proprieteId: targetPropertyId,
        statut: 'VACANT',
        dateLiberation: '2026-10-01',
      };
    });
    state.proprietes = state.proprietes.map((property) =>
      property.id === targetPropertyId ? { ...property, nombreLogements: count } : property
    );
    localStorage.setItem(key, JSON.stringify(state));
    return {
      logementCount: state.logements.length,
      localStorageBytes: new Blob([JSON.stringify(state)]).size,
    };
  }, { key: storageKey, count: unitCount, propertyId });

  assert.equal(fixture.logementCount, unitCount);
  console.log(`Fixture synthétique: ${fixture.logementCount} logements; localStorage=${fixture.localStorageBytes} octets.`);

  for (let trial = 1; trial <= 3; trial += 1) {
    const startedAt = Date.now();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('aside nav').waitFor();
    await page.locator('aside nav').getByRole('button', { name: 'Propriétaires', exact: true }).click();
    await page.getByRole('button', { name: /R.sidence La Paix/ }).first().click();
    await page.getByText('Logements (500)', { exact: true }).waitFor();
    const rows = page.locator('table tbody tr');
    await page.getByText('QA-500', { exact: true }).first().waitFor();
    const rowCount = await rows.count();
    const elapsedMs = Date.now() - startedAt;
    assert.equal(rowCount, unitCount);
    console.log(`Essai ${trial}: détail propriété + ${rowCount} lignes rendu(s) en ${elapsedMs} ms.`);
    assert.ok(elapsedMs < 5000, `Ouverture au-dessus du seuil 5000 ms: ${elapsedMs} ms`);
  }

  console.log('Recherche produit sur 500 logements: non mesurée (aucun filtre de recherche dans le tableau des logements).');
  await context.close();
} finally {
  await browser.close();
}
