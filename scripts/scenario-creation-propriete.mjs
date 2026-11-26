import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.join(scriptDir, '..', 'captures', 'scenario-creation-propriete');
const baseUrl = process.env.APP_URL || 'http://127.0.0.1:5173';
const stateKey = 'preuvileo_state_v4';

await fs.mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  colorScheme: 'light',
});
const page = await context.newPage();
page.on('pageerror', (error) => {
  throw new Error(`Erreur de page : ${error.message}`);
});

async function capture(name) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(180);
  const file = path.join(outputDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log(`Capture : ${file}`);
}

async function waitForToasts() {
  for (let essai = 0; essai < 24; essai += 1) {
    if ((await page.locator('[data-sonner-toast]').count()) === 0) return;
    await page.waitForTimeout(250);
  }
}

async function makeImage(color, label) {
  const dataUrl = await page.evaluate(
    ({ couleur, texte }) => {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 300;
      const contexte = canvas.getContext('2d');
      if (!contexte) return '';
      contexte.fillStyle = couleur;
      contexte.fillRect(0, 0, canvas.width, canvas.height);
      contexte.fillStyle = 'rgba(255,255,255,0.92)';
      contexte.font = 'bold 38px sans-serif';
      contexte.fillText(texte, 28, 160);
      return canvas.toDataURL('image/png');
    },
    { couleur: color, texte: label }
  );
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

async function setTheme(theme) {
  for (let essai = 0; essai < 4; essai += 1) {
    const sombre = await page.evaluate(() =>
      document.documentElement.classList.contains('dark')
    );
    if ((theme === 'sombre') === sombre) return;
    await page.getByLabel('Changer le thème').dispatchEvent('click');
    await page.waitForTimeout(180);
  }
  throw new Error(`Impossible de passer au thème ${theme}.`);
}

try {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByLabel('Identifiant').fill('direction.demo');
  await page.locator('input[type="password"]').fill('direction2026');
  await page.getByRole('button', { name: /connecter|connexion/i }).click();
  await page.locator('aside nav').waitFor();

  await page.evaluate((cle) => {
    const brut = localStorage.getItem(cle);
    if (!brut) return;
    const etat = JSON.parse(brut);
    etat.config.theme = 'light';
    localStorage.setItem(cle, JSON.stringify(etat));
  }, stateKey);
  await page.reload({ waitUntil: 'networkidle' });
  await page.locator('aside nav').waitFor();

  const baseline = await page.evaluate((cle) => {
    const etat = JSON.parse(localStorage.getItem(cle) || '{}');
    return {
      proprietes: etat.proprietes?.length ?? 0,
      logements: etat.logements?.length ?? 0,
    };
  }, stateKey);
  assert.equal(baseline.proprietes, 13, 'Base de démonstration : 13 propriétés attendues.');
  assert.equal(baseline.logements, 17, 'Base de démonstration : 17 logements attendus.');

  await page
    .locator('aside nav')
    .getByRole('button', { name: 'Propriétaires', exact: false })
    .click();
  await page.getByRole('heading', { name: /Propriétaires/ }).waitFor();
  await page.getByRole('button', { name: 'Nouvelle propriété' }).click();
  const tiroir = page.locator('[data-ui-sheet]');
  await tiroir.waitFor({ state: 'visible' });
  await page.getByLabel('Nom du bien / résidence').waitFor();

  await page.getByLabel('Nom du bien / résidence').fill('Résidence Playwright');
  await page.getByLabel('Localité').fill('Bonoua');
  await page.getByLabel('Adresse ou repère géographique').fill('Rue du test 12');
  await page.getByLabel('Propriétaire bailleur').selectOption({ index: 1 });
  await page.getByText(/Mandat actif|Aucun mandat actif/).first().waitFor();
  await capture('tiroir-informations-clair');

  await page.getByRole('button', { name: /2\. Photos/ }).click();
  await page.getByText('Sélectionner des images').waitFor();
  const images = [
    { name: 'photo1.png', mimeType: 'image/png', buffer: await makeImage('#0071D7', 'Photo 1') },
    { name: 'photo2.png', mimeType: 'image/png', buffer: await makeImage('#FC5A0F', 'Photo 2') },
    { name: 'photo3.png', mimeType: 'image/png', buffer: await makeImage('#16A34A', 'Photo 3') },
  ];
  await tiroir.locator('input[type="file"]').setInputFiles(images);
  await page.getByText('photo1.png').waitFor();
  await page.getByText('photo3.png').waitFor();
  await page.getByLabel('Définir la photo 2 comme couverture').click();
  await capture('tiroir-photos-clair');

  await page.getByRole('button', { name: /3\. Logements/ }).click();
  await page.getByLabel('Nombre total de logements').fill('4');
  await page.getByLabel('Référence du logement 4').waitFor();

  for (let index = 1; index <= 4; index += 1) {
    await page.getByLabel(`Référence du logement ${index}`).fill(`PW-0${index}`);
    await page
      .getByLabel(`Type du logement ${index}`)
      .selectOption(index === 4 ? 'Magasin' : index === 3 ? 'Villa' : 'Studio');
    await page
      .getByLabel(`Loyer du logement ${index}`)
      .fill(String(index === 4 ? 0 : 50000 + index * 10000));
    await page.getByLabel(`Compteur CIE du logement ${index}`).fill(`CIE-PW-${index}`);
    await page.getByLabel(`Compteur SODECI du logement ${index}`).fill(`SOD-PW-${index}`);
  }
  await tiroir.locator('input[type="checkbox"]').last().check();
  await waitForToasts();
  await capture('tiroir-logements-clair');

  await setTheme('sombre');
  await capture('tiroir-logements-sombre');
  await setTheme('clair');

  await page.getByRole('button', { name: 'Créer la propriété' }).click();
  await tiroir.waitFor({ state: 'hidden', timeout: 15000 });

  const apres = await page.evaluate((cle) => {
    const etat = JSON.parse(localStorage.getItem(cle) || '{}');
    const propriete = (etat.proprietes || []).find(
      (item) => item.nom === 'Résidence Playwright'
    );
    return {
      proprietes: etat.proprietes?.length ?? 0,
      logements: etat.logements?.length ?? 0,
      propriete,
      unites: propriete
        ? (etat.logements || []).filter((item) => item.proprieteId === propriete.id)
        : [],
    };
  }, stateKey);

  assert.equal(apres.proprietes, baseline.proprietes + 1, 'Une propriété doit être ajoutée.');
  assert.equal(apres.logements, baseline.logements + 4, 'Quatre logements doivent être ajoutés.');
  assert.ok(apres.propriete, 'La propriété créée doit exister dans l’état local.');
  assert.equal(apres.propriete.nombrePhotos, 3, 'La propriété doit compter 3 photos.');
  assert.ok(
    String(apres.propriete.photoUrl).startsWith('data:image/'),
    'La photo de couverture doit être un data URL.'
  );
  assert.equal(apres.unites.length, 4, 'Les 4 logements doivent être rattachés à la propriété.');
  assert.equal(
    apres.unites.filter((unite) => unite.aConfigurer).length,
    1,
    'Un logement doit être marqué à configurer.'
  );
  assert.equal(
    apres.unites.filter((unite) => unite.statut === 'VACANT').length,
    4,
    'Les logements créés doivent être vacants.'
  );

  const photosIndexedDb = await page.evaluate(
    (proprieteId) =>
      new Promise((resolve, reject) => {
        const requete = indexedDB.open('preuvileo_photos');
        requete.onerror = () => reject(requete.error);
        requete.onsuccess = () => {
          const base = requete.result;
          const transaction = base.transaction('photos', 'readonly');
          const index = transaction.objectStore('photos').index('proprieteId');
          const compteur = index.count(proprieteId);
          compteur.onsuccess = () => {
            resolve(compteur.result);
            base.close();
          };
          compteur.onerror = () => reject(compteur.error);
        };
      }),
    apres.propriete.id
  );
  assert.equal(photosIndexedDb, 3, 'IndexedDB doit contenir 3 photos pour la propriété.');

  const carte = page
    .locator('button')
    .filter({ hasText: 'Résidence Playwright' })
    .first();
  await carte.waitFor();
  const sourceCarte = await carte.locator('img').getAttribute('src');
  assert.ok(
    String(sourceCarte).startsWith('data:image/'),
    'La carte de la propriété doit afficher la photo de couverture.'
  );
  await waitForToasts();
  await capture('carte-propriete-clair');

  await carte.click();
  await page.getByRole('heading', { name: 'Résidence Playwright' }).waitFor();
  const sourceFiche = await page
    .locator('main img[alt="Résidence Playwright"]')
    .first()
    .getAttribute('src');
  assert.ok(
    String(sourceFiche).startsWith('data:image/'),
    'La fiche propriété doit afficher la photo de couverture.'
  );
  await page.getByText('4 logements prévus').waitFor();
  await page.getByText('PW-01').first().waitFor();
  await page.getByRole('button', { name: 'Modifier la propriété' }).waitFor();
  await capture('fiche-propriete-clair');

  await page.getByRole('button', { name: 'Modifier la propriété' }).click();
  await tiroir.waitFor({ state: 'visible' });
  await page.getByRole('button', { name: /3\. Logements \(4\)/ }).click();
  await page.getByLabel('Référence du logement 4').waitFor();
  await page.getByRole('button', { name: /2\. Photos \(3\)/ }).click();
  await page.getByText('photo1.png').waitFor();
  await page.getByRole('button', { name: 'Annuler' }).click();
  await tiroir.waitFor({ state: 'hidden' });

  await page
    .locator('aside nav')
    .getByRole('button', { name: 'Tableau de bord', exact: false })
    .click();
  await page.getByRole('heading', { name: /Bonjour/ }).waitFor();
  const compteurProprietes = await page
    .getByText('Propriétés', { exact: true })
    .locator('..')
    .locator('div')
    .nth(1)
    .textContent();
  assert.equal(
    Number(compteurProprietes?.trim()),
    apres.proprietes,
    'Le tableau de bord doit afficher le nouveau nombre de propriétés.'
  );
  await page.getByText(new RegExp(`/${apres.logements} lots`)).waitFor();
  await capture('tableau-de-bord-clair');

  console.log(
    `Scénario réussi : ${baseline.proprietes} → ${apres.proprietes} propriétés, ` +
      `${baseline.logements} → ${apres.logements} lots, 3 photos IndexedDB.`
  );
} finally {
  await context.close();
  await browser.close();
}
