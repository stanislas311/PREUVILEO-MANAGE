import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.CAPTURE_DIR
  ? path.resolve(process.env.CAPTURE_DIR)
  : path.join(scriptDir, '..', 'captures', 'recette');
const baseUrl = process.env.APP_URL || 'http://127.0.0.1:3000';
const storageKey = 'preuvileo_state_v4';
const accounts = {
  directrice: ['direction.demo', 'direction2026'],
  gestionnaire: ['gestionnaire.demo', 'gestion2026'],
  agent: ['agent.bonoua', 'bonoua2026'],
};

fs.mkdirSync(outputDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const failures = [];
const scenarioFilter = process.env.SCENARIO_FILTER;

async function loginPage(page, role = 'directrice') {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByLabel('Identifiant').fill(accounts[role][0]);
  await page.locator('input[type="password"]').fill(accounts[role][1]);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.locator('aside nav').waitFor();
}

async function openSession(role = 'directrice') {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await loginPage(page, role);
  return { context, page };
}

async function go(page, label) {
  await page.locator('aside nav').getByRole('button', { name: label, exact: false }).click();
}

async function readState(page) {
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), storageKey);
}

async function saveScenario(page, name, status) {
  const file = path.join(outputDir, `${name}-${status}.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log(`${name}: ${status} · ${file}`);
}

async function runScenario(name, role, run) {
  if (scenarioFilter && !name.includes(scenarioFilter)) return;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  try {
    await loginPage(page, role);
    await run(page);
    await saveScenario(page, name, 'ok');
  } catch (error) {
    await saveScenario(page, name, 'echec');
    failures.push({ name, error });
    console.error(`${name}: arrêt à la première erreur — ${error instanceof Error ? error.message : error}`);
  } finally {
    await context.close();
  }
}

async function pay(page, tenant, amount, date, { expectDuplicate = false } = {}) {
  const initialState = await readState(page);
  await page.getByRole('button', { name: 'Enregistrer un paiement' }).click();
  const search = page.getByPlaceholder('Rechercher nom, code, téléphone…');
  if (await search.isVisible()) {
    await search.fill(`${tenant.prenom} ${tenant.nom}`);
    await page.getByRole('button', { name: new RegExp(`${tenant.prenom} ${tenant.nom}`) }).last().click();
  }
  await page.getByText('Montant (FCFA)', { exact: true }).locator('..').locator('input').fill(String(amount));
  await page.locator('input[type="date"]').last().fill(date);
  await page.getByRole('button', { name: 'Valider le paiement' }).click();
  const duplicateCheckbox = page.getByLabel('Confirmer malgré le doublon probable');
  if (expectDuplicate) {
    await duplicateCheckbox.waitFor();
    if ((await readState(page)).paiements.length !== initialState.paiements.length) {
      throw new Error('Un paiement a été écrit avant la confirmation du doublon.');
    }
    await page.getByRole('button', { name: 'Valider le paiement' }).click();
    await page.getByText('Confirmez qu’il ne s’agit pas d’un doublon.').waitFor();
    if ((await readState(page)).paiements.length !== initialState.paiements.length) {
      throw new Error('Le paiement a été enregistré sans confirmation explicite.');
    }
    await duplicateCheckbox.check();
    await page.getByRole('button', { name: 'Valider le paiement' }).click();
  } else if (await duplicateCheckbox.count()) {
    throw new Error('Un avertissement de doublon inattendu est apparu.');
  }
  await page.getByRole('heading', { name: 'Enregistrer un paiement' }).waitFor({ state: 'hidden' });
}

await runScenario('connexion-droits-par-role', 'directrice', async (page) => {
  const directorNav = (await page.locator('aside nav button').allTextContents()).join(' ');
  if (!directorNav.includes('Administration') || !directorNav.includes('Rapports')) {
    throw new Error('La directrice ne voit pas les fonctions attendues.');
  }
  for (const role of ['gestionnaire', 'agent']) {
    const { context, page: rolePage } = await openSession(role);
    try {
      const nav = await rolePage.locator('aside nav button').allTextContents();
      if (role === 'agent' && (nav.length !== 1 || !nav[0].includes('Vacants'))) {
        throw new Error(`Navigation Agent hors périmètre : ${nav.join(', ')}`);
      }
      if (role === 'gestionnaire' && !nav.includes('Propriétaires')) {
        throw new Error('Le Gestionnaire ne voit pas ses fonctions autorisées.');
      }
    } finally {
      await context.close();
    }
  }
});

await runScenario('entree-locataire-bail-caution-avance-quittance', 'directrice', async (page) => {
  await go(page, 'Locataires');
  await page.getByRole('button', { name: 'Nouveau locataire' }).click();
  await page.getByLabel('Nom de famille').fill('N’Guessan');
  await page.getByLabel('Prénom(s)').fill('Awa');
  await page.getByLabel('Téléphone principal').fill('0700000401');
  await page.getByLabel('Numéro de la CNI').fill('DEMO-CNI-401');
  await page.getByRole('button', { name: 'Créer le locataire' }).click();
  const stateAfterCreation = await readState(page);
  const tenant = stateAfterCreation.locataires.find((item) => item.telephone === '0700000401');
  if (!tenant) throw new Error('Le locataire de démonstration n’a pas été créé.');
  const row = page.getByRole('row').filter({ hasText: 'N’Guessan Awa' });
  await row.getByRole('button', { name: 'Établir un bail' }).click();
  await page.getByLabel('Locataire titulaire').selectOption(String(tenant.id));
  const availableUnits = await page.getByLabel('Logement à attribuer').locator('option').count();
  if (availableUnits < 2) throw new Error('Aucun logement vacant sélectionnable.');
  await page.getByLabel('Logement à attribuer').selectOption({ index: 1 });
  if (
    !(await page
      .getByLabel('Un seul versement caution + avance (une quittance)', { exact: true })
      .isChecked())
  ) {
    throw new Error('Le scénario doit émettre une quittance pour le versement combiné caution + avance.');
  }
  await page.getByRole('button', { name: 'Valider et activer le bail' }).click();
  const stateAfterLease = await readState(page);
  const lease = stateAfterLease.baux.find(
    (item) => item.locataireId === tenant.id && item.statut === 'ACTIF'
  );
  if (!lease) throw new Error('Le bail créé n’est pas présent dans le store.');
  const entrancePayments = stateAfterLease.paiements.filter(
    (item) => item.bailId === lease.id && !item.annule
  );
  const entranceReceipts = stateAfterLease.quittances.filter(
    (item) => item.locataireId === tenant.id && !item.annulee
  );
  if (
    entrancePayments.length !== 1 ||
    entrancePayments[0].montant !== lease.montantCaution + lease.montantAvance ||
    entranceReceipts.length !== 1 ||
    entranceReceipts[0].paiementId !== entrancePayments[0].id ||
    entranceReceipts[0].montant !== entrancePayments[0].montant ||
    entranceReceipts[0].avance !== lease.montantAvance
  ) {
    throw new Error('Le versement combiné doit produire un seul paiement et une quittance au montant total.');
  }
  if (!stateAfterLease.cautions.some((item) => item.bailId === lease.id && item.montantVerse === lease.montantCaution)) {
    throw new Error('La caution du nouveau bail n’a pas été enregistrée au bon montant.');
  }
  await row.getByRole('button', { name: 'Dossier' }).click();
  await page.getByText('Caution entrée (2 mois)').waitFor();
  await page.getByText('Avances entrée (2 mois)').waitFor();
  const receiptNumber = String(entranceReceipts[0].numero).padStart(7, '0');
  const receiptBadge = page.getByText(`N° ${receiptNumber}`, { exact: true });
  const expectedReceiptOccurrences = stateAfterLease.affectations.filter(
    (item) => item.paiementId === entrancePayments[0].id
  ).length;
  if ((await receiptBadge.count()) !== expectedReceiptOccurrences) {
    throw new Error('La quittance doit apparaître uniquement sur les échéances couvertes par le versement.');
  }
});

await runScenario('paiement-partiel-puis-complement', 'directrice', async (page) => {
  const before = await readState(page);
  const firstDue = [...before.echeances]
    .filter((entry) => entry.resteDu > 2000 && entry.statut !== 'SOLDEE')
    .sort((a, b) => a.annee - b.annee || a.mois - b.mois)[0];
  if (!firstDue) throw new Error('Aucune échéance non soldée adaptée au paiement partiel.');
  const bail = before.baux.find((item) => item.id === firstDue.bailId);
  const tenant = before.locataires.find((item) => item.id === bail?.locataireId);
  if (!tenant) throw new Error('Locataire de l’échéance introuvable.');
  const partialAmount = Math.floor(firstDue.resteDu / 2);
  await go(page, 'Loyers');
  await pay(page, tenant, partialAmount, before.config.dateReferenceSimulation);
  let state = await readState(page);
  let current = state.echeances.find((entry) => entry.id === firstDue.id);
  if (current?.statut !== 'PARTIELLE' || current.resteDu <= 0) {
    throw new Error('Le premier encaissement n’a pas rendu l’échéance partielle.');
  }
  await pay(page, tenant, current.resteDu, before.config.dateReferenceSimulation, {
    expectDuplicate: true,
  });
  state = await readState(page);
  current = state.echeances.find((entry) => entry.id === firstDue.id);
  if (current?.statut !== 'SOLDEE' || current.resteDu !== 0) {
    throw new Error('Le complément n’a pas soldé exactement l’échéance.');
  }
});

await runScenario('doublon-avec-avertissement', 'directrice', async (page) => {
  const state = await readState(page);
  const existing = state.paiements.find((payment) => !payment.annule);
  if (!existing) throw new Error('Aucun paiement existant pour le test de doublon.');
  const bail = state.baux.find((item) => item.id === existing.bailId);
  const tenant = state.locataires.find((item) => item.id === bail?.locataireId);
  if (!tenant) throw new Error('Locataire du paiement existant introuvable.');
  await go(page, 'Loyers');
  await page.getByRole('button', { name: 'Enregistrer un paiement' }).click();
  await page.getByPlaceholder('Rechercher nom, code, téléphone…').fill(`${tenant.prenom} ${tenant.nom}`);
  await page.getByRole('button', { name: new RegExp(`${tenant.prenom} ${tenant.nom}`) }).last().click();
  await page.getByText('Montant (FCFA)', { exact: true }).locator('..').locator('input').fill(String(existing.montant));
  await page.locator('input[type="date"]').last().fill(existing.datePaiement);
  await page.getByRole('button', { name: 'Valider le paiement' }).click();
  await page.getByLabel('Confirmer malgré le doublon probable').waitFor();
  const duplicateState = await readState(page);
  if (duplicateState.paiements.length !== state.paiements.length) {
    throw new Error('Le doublon a créé une écriture avant confirmation.');
  }
  await page.getByRole('button', { name: 'Valider le paiement' }).click();
  await page.getByText('Confirmez qu’il ne s’agit pas d’un doublon.').waitFor();
  if ((await readState(page)).paiements.length !== state.paiements.length) {
    throw new Error('Le paiement a été persisté sans confirmation.');
  }
  await page.getByLabel('Confirmer malgré le doublon probable').check();
  await page.getByRole('button', { name: 'Valider le paiement' }).click();
  const confirmedState = await readState(page);
  const confirmed = confirmedState.paiements.find(
    (payment) => !state.paiements.some((existingPayment) => existingPayment.id === payment.id)
  );
  if (!confirmed?.confirmeDoublon) {
    throw new Error('La confirmation du doublon n’a pas été enregistrée sur le paiement.');
  }
});

await runScenario('annulation-avec-motif', 'directrice', async (page) => {
  const state = await readState(page);
  const tenant = state.locataires.find((item) =>
    state.baux.some((bail) => bail.locataireId === item.id && bail.statut === 'ACTIF')
  );
  if (!tenant) throw new Error('Aucun locataire avec bail actif.');
  await go(page, 'Loyers');
  await pay(page, tenant, 1234, state.config.dateReferenceSimulation);
  await page.getByRole('button', { name: 'Quittances' }).click();
  await page.getByRole('button', { name: 'Annuler paiement' }).last().click();
  await page.getByPlaceholder('Ex. Erreur de montant / doublon confirmé').fill('Test de recette annulé');
  await page.getByRole('button', { name: 'Confirmer l’annulation' }).click();
  const after = await readState(page);
  if (!after.paiements.some((item) => item.annule && item.motifAnnulation === 'Test de recette annulé')) {
    throw new Error('L’annulation avec motif n’a pas été persistée.');
  }
});

await runScenario('releve-et-versement', 'directrice', async (page) => {
  await go(page, 'Versements');
  await page.getByRole('heading', { name: 'Versements propriétaires' }).waitFor();
  await page.getByText('Par propriétaire').waitFor();
  const before = await readState(page);
  const expectedPayout = before.versements.find((item) => item.statut === 'A_VERSER');
  const payout = page.getByRole('button', { name: 'Verser', exact: true }).first();
  await payout.waitFor();
  if (!expectedPayout) throw new Error('Aucun versement en attente dans le jeu de recette.');
  await payout.click();
  await page.getByRole('button', { name: 'Confirmer versé' }).click();
  await page.getByText('Versement marqué comme versé').waitFor();
  const after = await readState(page);
  if (!after.versements.some((item) => item.id === expectedPayout.id && item.statut === 'VERSE')) {
    throw new Error('Le versement confirmé n’a pas été persisté comme versé.');
  }
  await page.getByRole('button', { name: /Relevé/ }).first().click();
  await page.getByText('Relevé de gestion locative').waitFor();
});

await runScenario('cloture-et-correction-auditee', 'directrice', async (page) => {
  await go(page, 'Versements');
  const closeButton = page.getByRole('button', { name: 'Clôturer le mois' });
  await closeButton.waitFor();
  if (!(await closeButton.isEnabled())) throw new Error('La clôture devrait être disponible dans ce scénario isolé.');
  await closeButton.click();
  await page.getByText(/Validation comptable officielle · Totaux figés/).last().waitFor();
  await page.getByRole('button', { name: 'Confirmer la clôture' }).click();
  await page.getByText(/clôturé avec succès/).waitFor();
  await page.getByPlaceholder('Motif de correction obligatoire').fill('Correction recette auditée');
  const expected = page.getByLabel('Total attendu corrigé');
  const paid = page.getByLabel('Total encaissé corrigé');
  const rest = page.getByLabel('Reste corrigé');
  const currentExpected = Number(await expected.inputValue());
  const currentPaid = Number(await paid.inputValue());
  const currentRest = Number(await rest.inputValue());
  await expected.fill(String(currentExpected + 1));
  await rest.fill(String(currentRest + 1));
  await page.getByRole('button', { name: 'Tracer une correction' }).click();
  await page.getByText('Correction tracée au journal').waitFor();
  const state = await readState(page);
  if (!state.journal.some((entry) => entry.details.includes('Correction recette auditée'))) {
    throw new Error('La correction n’est pas présente au journal.');
  }
});

await runScenario('retard-relance-dossier-issue', 'directrice', async (page) => {
  await go(page, 'Impayés');
  await page.getByRole('heading', { name: 'Impayés & procédures' }).waitFor();
  const reminder = page.getByRole('button', { name: 'Relancer' }).first();
  if (await reminder.count()) {
    await reminder.click();
    await page.getByRole('button', { name: /Copier/ }).waitFor();
    await page.getByRole('button', { name: /Fermer|Annuler/ }).last().click();
  }
  const open = page.getByRole('button', { name: 'Ouvrir un dossier' });
  if (await open.isEnabled()) {
    await open.click();
    const select = page.getByLabel('Sélectionner le bail / locataire concerné');
    if (await select.locator('option').count() > 1) {
      await select.selectOption({ index: 1 });
      await page.getByRole('button', { name: 'Ouvrir le dossier' }).click();
      await page.getByRole('button', { name: 'Suivre le dossier' }).last().click();
      await page.getByText(/Étape en cours|Étape de procédure/).waitFor();
    }
  }
});

await runScenario('import-excel-anomalies-annulation-lot', 'directrice', async (page) => {
  await go(page, 'Administration');
  await page.getByRole('button', { name: 'Import Excel' }).click();
  const input = page.locator('input[type="file"]').first();
  await input.setInputFiles(path.join(scriptDir, '..', 'public', 'sample-import-ramia.xlsx'));
  await page.getByText(/Phase 1 : Rapport d'analyse/).waitFor();
  await page.getByRole('button', { name: /Valider et importer/ }).click();
  await page.getByText(/Importation réussie/).waitFor();
  await page.getByRole('button', { name: 'Annuler ce lot' }).last().click();
  await page.getByRole('button', { name: 'Annuler le lot' }).click();
  const stateAfterRollback = await readState(page);
  const batch = stateAfterRollback.importBatches.at(-1);
  if (batch?.statut !== 'ANNULE_ROLLBACK') {
    throw new Error(`Le lot importé n’a pas été annulé (statut: ${batch?.statut ?? 'absent'}).`);
  }
  for (const id of batch.createdLocataireIds) {
    if (stateAfterRollback.locataires.some((tenant) => tenant.id === id)) {
      throw new Error(`Le rollback a laissé le locataire importé ${id}.`);
    }
  }
  for (const id of batch.createdLogementIds) {
    if (stateAfterRollback.logements.some((unit) => unit.id === id)) {
      throw new Error(`Le rollback a laissé le logement importé ${id}.`);
    }
    for (const id of batch.createdBailIds) {
      if (stateAfterRollback.baux.some((lease) => lease.id === id)) {
        throw new Error(`Le rollback a laissé le bail importé ${id}.`);
      }
    }
  }
});

await runScenario('sauvegarde-restauration-sans-rechargement', 'directrice', async (page) => {
  await go(page, 'Rapports');
  const [backupDownload] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Télécharger une sauvegarde' }).click(),
  ]);
  const backupPath = await backupDownload.path();
  if (!backupPath) throw new Error('Le téléchargement de sauvegarde est vide.');
  const backupDocument = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  const backupBefore = backupDocument.state;
  const input = page.locator('input[type="file"]');
  const navigationCount = { value: 0 };
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame()) navigationCount.value += 1;
  });
  await go(page, 'Vacants');
  await page.getByRole('button', { name: 'Planifier une visite' }).first().click();
  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill('Sauvegarde');
  await page.getByRole('textbox', { name: 'Prénom', exact: true }).fill('Test');
  await page.getByRole('textbox', { name: 'Téléphone', exact: true }).fill('0700000499');
  await page.getByRole('button', { name: 'Enregistrer la visite' }).click();
  await go(page, 'Rapports');
  await input.setInputFiles(backupPath);
  await page.getByRole('button', { name: 'Restaurer la sauvegarde' }).click();
  await page.getByText('Sauvegarde restaurée ; tous les écrans ont été actualisés sans rechargement.').waitFor();
  const restored = await readState(page);
  const withoutJournal = ({ journal, ...value }) => value;
  if (JSON.stringify(withoutJournal(restored)) !== JSON.stringify(withoutJournal(backupBefore))) {
    throw new Error('L’état restauré diffère du point de sauvegarde.');
  }
  if (navigationCount.value !== 0) throw new Error('Une navigation/recharge a eu lieu pendant la restauration.');
  await go(page, 'Vacants');
  if (JSON.stringify((await readState(page)).logements) !== JSON.stringify(backupBefore.logements)) {
    throw new Error('L’écran Vacants ne reflète pas les données restaurées.');
  }
});

await runScenario('vacant-visite-frais-attribution-bail', 'agent', async (page) => {
  await page.getByRole('button', { name: 'Planifier une visite' }).first().click();
  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill('Kouadio');
  await page.getByRole('textbox', { name: 'Prénom', exact: true }).fill('Aya');
  await page.getByRole('textbox', { name: 'Téléphone', exact: true }).fill('0700000402');
  await page.getByRole('button', { name: 'Enregistrer la visite' }).click();
  const row = page.getByRole('row').filter({ hasText: 'Aya Kouadio' });
  await row.getByRole('combobox').selectOption('ACCEPTEE');
  await row.getByRole('button', { name: 'Encaisser frais' }).click();
  await page.getByRole('button', { name: 'Confirmer l’encaissement' }).click();
  await row.getByRole('button', { name: 'Attribuer ce logement à ce candidat' }).click();
  const sheet = page.locator('[data-ui-sheet]');
  await sheet.getByRole('heading', { name: 'Attribuer un logement' }).waitFor();
  await sheet.getByRole('button', { name: 'Continuer' }).click();
  await sheet.getByRole('button', { name: 'Continuer' }).click();
  await sheet.getByRole('checkbox').check();
  await sheet.getByRole('button', { name: "Confirmer l'attribution" }).click();
  await page.getByText('Logement attribué', { exact: true }).waitFor();
  const state = await readState(page);
  const transformed = state.candidats.find((item) => item.nom === 'Kouadio');
  const tenant = transformed && state.locataires.find((item) => item.id === transformed.locataireId);
  const lease = tenant && state.baux.find((item) => item.locataireId === tenant.id);
  if (
    !transformed?.transformeEnLocataire ||
    !tenant ||
    tenant.prenom !== 'Aya' ||
    tenant.telephone !== '0700000402' ||
    !lease ||
    lease.logementId !== transformed.logementViseId
  ) {
    throw new Error('La transformation candidat → locataire → bail n’a pas abouti.');
  }
});

await runScenario('cycle-attribution-liberation-logement', 'directrice', async (page) => {
  await go(page, 'Vacants');
  const before = await readState(page);
  await page.getByRole('button', { name: 'Attribuer', exact: true }).first().click();
  const attributionSheet = page.locator('[data-ui-sheet]');
  await attributionSheet.getByRole('heading', { name: 'Attribuer un logement' }).waitFor();
  await attributionSheet.getByRole('button', { name: 'Nouveau locataire' }).click();
  await attributionSheet.getByRole('textbox', { name: 'Nom', exact: true }).fill('Cycle');
  await attributionSheet.getByRole('textbox', { name: 'Prénom', exact: true }).fill('Vie');
  await attributionSheet.getByRole('textbox', { name: 'Téléphone', exact: true }).fill('0700000498');
  await attributionSheet.getByLabel('Numéro de la CNI').fill('DEMO-CNI-498');
  await attributionSheet.getByRole('button', { name: 'Continuer' }).click();
  await attributionSheet.getByRole('button', { name: 'Continuer' }).click();
  await attributionSheet.getByRole('checkbox').check();
  await attributionSheet.getByRole('button', { name: "Confirmer l'attribution" }).click();
  await page.getByText('Logement attribué', { exact: true }).waitFor();

  const afterAttribution = await readState(page);
  const tenant = afterAttribution.locataires.find((item) => item.telephone === '0700000498');
  const lease = tenant && afterAttribution.baux.find(
    (item) => item.locataireId === tenant.id && item.statut === 'ACTIF'
  );
  if (!tenant || !lease) throw new Error('Le logement n’a pas été attribué au nouveau locataire.');
  if (before.baux.some((item) => item.logementId === lease.logementId && item.statut === 'ACTIF')) {
    throw new Error('Le logement attribué n’était pas vacant.');
  }

  await attributionSheet.getByRole('button', { name: 'Ouvrir le dossier locataire' }).click();
  await page.getByRole('button', { name: 'Libérer le logement' }).click();
  const liberationSheet = page.locator('[data-ui-sheet]');
  await liberationSheet.getByRole('heading', { name: 'Libérer le logement' }).waitFor();
  const [entryYear, entryMonth] = lease.dateEntree.split('-').map(Number);
  const exitDate = new Date(Date.UTC(entryYear, entryMonth, 0)).toISOString().slice(0, 10);
  await liberationSheet.getByLabel('Date de sortie').fill(exitDate);
  const impayesCheckbox = liberationSheet.getByRole('checkbox', { name: /J'ai pris connaissance/ });
  if (await impayesCheckbox.count()) await impayesCheckbox.check();
  await liberationSheet.getByRole('checkbox', { name: /Je confirme la libération/ }).check();
  await liberationSheet.getByRole('button', { name: 'Confirmer la libération' }).click();
  await page.getByText('Logement libéré', { exact: true }).waitFor();

  const afterLiberation = await readState(page);
  const closedLease = afterLiberation.baux.find((item) => item.id === lease.id);
  const unit = afterLiberation.logements.find((item) => item.id === lease.logementId);
  if (
    !closedLease ||
    closedLease.statut !== 'TERMINE' ||
    closedLease.dateSortie !== exitDate ||
    !unit ||
    unit.statut !== 'VACANT' ||
    unit.dateLiberation !== exitDate
  ) {
    throw new Error('La libération n’a pas clôturé le bail ni rendu le logement vacant.');
  }
});

await browser.close();
if (failures.length) {
  process.exitCode = 1;
  console.error(`${failures.length} scénario(s) en échec; captures produites dans ${outputDir}.`);
} else {
  console.log('Tous les scénarios Playwright ont réussi.');
}
