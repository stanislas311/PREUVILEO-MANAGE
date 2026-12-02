import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.join(scriptDir, '..', 'captures', 'dialog-layout');
const baseUrl = process.env.APP_URL || 'http://localhost:3000';
const appStateKey = 'preuvileo_state_v4';
const inventoryButtonSelector = 'button:not(aside nav button):not(section[aria-live] button)';
const viewports = [
  { width: 1920, height: 900 },
  { width: 1440, height: 900 },
  { width: 1366, height: 650 },
  { width: 1280, height: 720 },
];
const themes = ['clair', 'sombre'];
const browserZoom = 1.25;
let inventoryMode = false;
const targets = [
  { id: 'nouvelle-propriete', page: 'Propriétaires', open: openNewProperty },
  { id: 'nouveau-locataire', page: 'Locataires', open: openNewTenant },
  { id: 'creation-bail', page: 'Locataires', open: openLease },
  { id: 'attribution-logement', page: 'Vacants', open: openAttribution },
  { id: 'liberation-logement', page: 'Locataires', open: openLiberation },
  { id: 'enregistrer-paiement', page: 'Loyers', open: openPayment },
  { id: 'quittance', page: 'Loyers', open: openQuittance },
  { id: 'releve', page: 'Versements', open: openStatement },
  { id: 'import-excel', page: 'Administration', open: openImportPreview, isPanel: true },
];
const activeTargets = process.env.DIALOG_TARGET
  ? targets.filter((target) => target.id === process.env.DIALOG_TARGET)
  : targets;

await fs.mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const results = [];

async function login(page) {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByLabel('Identifiant').fill('direction.demo');
  await page.locator('input[type="password"]').fill('direction2026');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.locator('aside nav').waitFor();
}

async function navigate(page, label) {
  await page.locator('aside nav').getByRole('button', { name: label, exact: false }).click();
  await page.getByRole('status').waitFor({ state: 'hidden', timeout: 30000 });
  const main = page.locator('main');
  await main.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
}

async function openNewProperty(page) {
  const trigger = page.getByRole('button', { name: 'Nouvelle propriété' });
  await trigger.click();
  return trigger;
}

async function openNewTenant(page) {
  const trigger = page.getByRole('button', { name: 'Nouveau locataire' });
  await trigger.click();
  return trigger;
}

async function openLease(page) {
  await page.getByRole('button', { name: 'Nouveau locataire' }).click();
  await page.getByLabel('Nom de famille').fill('Layout');
  await page.getByLabel('Prénom(s)').fill('Test');
  await page.getByLabel('Téléphone principal').fill('0700012501');
  await page.getByLabel('Numéro de la pièce').fill('LAYOUT-TEST-125');
  await page.getByRole('button', { name: 'Créer le locataire' }).click();
  const establishLease = page.getByRole('button', { name: 'Établir un bail', exact: true }).last();
  await establishLease.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'center' }));
  await establishLease.click();
  return establishLease;
}

async function openAttribution(page) {
  const trigger = page.getByRole('button', { name: 'Attribuer', exact: true }).first();
  await trigger.click();
  return trigger;
}

async function openLiberation(page) {
  await page.getByRole('button', { name: 'Dossier', exact: false }).first().click();
  const trigger = page.getByRole('button', { name: 'Libérer le logement' });
  await trigger.click();
  return trigger;
}

async function openPayment(page) {
  const trigger = page.getByRole('button', { name: 'Enregistrer un paiement' });
  await trigger.click();
  return trigger;
}

async function openQuittance(page) {
  await page.getByRole('button', { name: 'Quittances' }).click();
  const trigger = page.getByRole('button', { name: 'Voir', exact: true }).first();
  await trigger.click();
  return trigger;
}

async function openStatement(page) {
  const trigger = page.getByRole('button', { name: 'Relevé', exact: true }).first();
  await trigger.click();
  return trigger;
}

function normalizeLabel(value) {
  return value.replace(/\s+/g, ' ').trim();
}

async function getButtonInventory(page) {
  const descriptors = await page.locator(inventoryButtonSelector).evaluateAll((buttons) =>
    buttons.map((button, index) => {
      const label = (
        button.getAttribute('aria-label') ||
        button.getAttribute('title') ||
        button.innerText ||
        ''
      ).replace(/\s+/g, ' ').trim();
      const bounds = button.getBoundingClientRect();
      const style = getComputedStyle(button);
      return {
        index,
        label: label || `[bouton sans libellé ${index + 1}]`,
        visible: bounds.width > 0 && bounds.height > 0 && style.visibility !== 'hidden' && style.display !== 'none',
        disabled: button.disabled || button.getAttribute('aria-disabled') === 'true',
        className: button.className,
        ariaSelected: button.getAttribute('aria-selected'),
        ariaPressed: button.getAttribute('aria-pressed'),
      };
    })
  );
  const occurrences = new Map();
  return descriptors.map((descriptor) => {
    const occurrence = occurrences.get(descriptor.label) ?? 0;
    occurrences.set(descriptor.label, occurrence + 1);
    return { ...descriptor, occurrence };
  });
}

async function getButtonGroupState(page, label, occurrence) {
  return page.locator(inventoryButtonSelector).evaluateAll((buttons, expected) => {
    const normalize = (button) => (
      button.getAttribute('aria-label') ||
      button.getAttribute('title') ||
      button.innerText ||
      ''
    ).replace(/\s+/g, ' ').trim();
    const target = buttons.filter((button) => normalize(button) === expected.label)[expected.occurrence];
    if (!target) return null;

    let container = target.parentElement;
    while (container && container !== document.body) {
      const members = Array.from(container.children).filter(
        (element) => element instanceof HTMLButtonElement
      );
      if (members.length >= 2 && members.includes(target)) {
        return members.map((button) => ({
          label: normalize(button),
          occurrence: Array.from(buttons)
            .slice(0, buttons.indexOf(button))
            .filter((candidate) => normalize(candidate) === normalize(button)).length,
          className: button.className,
          ariaSelected: button.getAttribute('aria-selected'),
          ariaPressed: button.getAttribute('aria-pressed'),
        }));
      }
      container = container.parentElement;
    }
    return null;
  }, { label, occurrence });
}

function isSelectedTabGroup(before, after, label) {
  if (!before || !after || before.length < 2 || before.length !== after.length) return false;
  if (before.some((button, index) => button.label !== after[index].label)) return false;
  const targetIndex = before.findIndex((button) => button.label === label);
  if (targetIndex < 0) return false;

  const changedIndexes = before.flatMap((button, index) =>
    button.className !== after[index].className ||
    button.ariaSelected !== after[index].ariaSelected ||
    button.ariaPressed !== after[index].ariaPressed
      ? [index]
      : []
  );
  return changedIndexes.length >= 2 && changedIndexes.includes(targetIndex);
}

async function getActiveScreen(page) {
  return page.evaluate((key) => {
    try {
      return JSON.parse(localStorage.getItem(key) || 'null')?.activeScreen ?? null;
    } catch {
      return null;
    }
  }, appStateKey);
}

async function waitForDisplayedSurface(page, timeoutMs = 400) {
  const surfaces = page.locator('[data-ui-modal], [data-ui-sheet]');
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const visible = await surfaces.evaluateAll((elements) =>
      elements.filter((element) => {
        const bounds = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return (
          bounds.width > 0 &&
          bounds.height > 0 &&
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          style.opacity !== '0' &&
          element.getAttribute('aria-hidden') !== 'true'
        );
      }).length
    );
    if (visible > 0) return true;
    await page.waitForTimeout(50);
  }
  return false;
}

async function closeDisplayedSurface(page) {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  if (await waitForDisplayedSurface(page, 100)) {
    const dialog = page.locator('[data-ui-modal]:visible, [data-ui-sheet]:visible').last();
    const cancel = dialog.getByRole('button', {
      name: /^(annuler|fermer|continuer la modification|conserver les données actuelles)$/i,
    }).first();
    if (await cancel.count()) await cancel.click();
  }
  await page.waitForFunction(
    () =>
      !Array.from(document.querySelectorAll('[data-ui-modal], [data-ui-sheet]')).some((element) => {
        const bounds = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return bounds.width > 0 && bounds.height > 0 && style.display !== 'none' && style.visibility !== 'hidden';
      }),
    null,
    { timeout: 5000 }
  );
}

async function enterInventoryPage(page, baseline, inventoryPage) {
  await page.evaluate((entries) => {
    localStorage.clear();
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
  }, baseline);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('aside nav button').first().waitFor();

  if (
    inventoryPage.navIndex !== null &&
    inventoryPage.navigationScreen &&
    (await getActiveScreen(page)) !== inventoryPage.navigationScreen
  ) {
    const navButton = page.locator('aside nav button').nth(inventoryPage.navIndex);
    await navButton.click();
    await page.waitForFunction(
      (expectedScreen) => {
        try {
          return JSON.parse(localStorage.getItem('preuvileo_state_v4') || 'null')?.activeScreen === expectedScreen;
        } catch {
          return false;
        }
      },
      inventoryPage.navigationScreen,
      { timeout: 10000 }
    );
    await page.locator('main .rentila-page').waitFor({ state: 'visible', timeout: 10000 });
  }

  await page.locator('main .rentila-page').waitFor({ state: 'visible', timeout: 10000 });

  for (const step of inventoryPage.routeSteps) {
    const buttonIndex = await page.locator(inventoryButtonSelector).evaluateAll((buttons, expected) => {
      const labels = buttons.map((element) => (
        element.getAttribute('aria-label') ||
        element.getAttribute('title') ||
        element.innerText ||
        ''
      ).replace(/\s+/g, ' ').trim());
      const matches = labels.flatMap((label, index) => label === expected.label ? [index] : []);
      return matches[expected.occurrence] ?? -1;
    }, { label: step.buttonLabel, occurrence: step.buttonOccurrence });
    if (buttonIndex < 0) {
      throw new Error(
        `Inventaire instable pour ${inventoryPage.name}: bouton de navigation « ${step.buttonLabel} » (occurrence ${step.buttonOccurrence + 1}) introuvable.`
      );
    }
    await page.locator(inventoryButtonSelector).nth(buttonIndex).click();
    await page.locator('main .rentila-page').waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForTimeout(50);
  }
  await page.locator('main').waitFor();
}

async function assertNestedSurface(page, baseline, inventoryPage) {
  await enterInventoryPage(page, baseline, inventoryPage);

  const propertyTrigger = page.getByRole('button', { name: 'Nouvelle propriété' });
  await propertyTrigger.click();
  const drawer = page.locator('[data-ui-sheet]').last();
  await drawer.waitFor({ state: 'visible', timeout: 10000 });

  const ownerTrigger = drawer.getByRole('button', { name: /Créer un nouveau propriétaire/i });
  await ownerTrigger.click();
  const nestedDialog = page.locator('[data-ui-modal]').last();
  await nestedDialog.waitFor({ state: 'visible', timeout: 10000 });
  await page.waitForTimeout(100);

  const metrics = await assertDialogGeometry(page, 'imbrique-nouveau-proprietaire');

  const centerBelongsToNested = await nestedDialog.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const center = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return Boolean(center && element.contains(center));
  });
  if (!centerBelongsToNested) {
    throw new Error(
      "Imbrication : l'élément au centre de la fenêtre imbriquée n'appartient pas à cette fenêtre."
    );
  }

  const stacking = await page.evaluate(() => {
    const sheet = document.querySelector('[data-ui-sheet]');
    const overlay = document.querySelector('[data-modal-overlay]');
    return {
      sheetZIndex: sheet ? Number.parseInt(getComputedStyle(sheet).zIndex, 10) : Number.NaN,
      overlayZIndex: overlay ? Number.parseInt(getComputedStyle(overlay).zIndex, 10) : Number.NaN,
    };
  });
  if (!(stacking.overlayZIndex > stacking.sheetZIndex)) {
    throw new Error(
      `Imbrication : la fenêtre imbriquée (${stacking.overlayZIndex}) n'est pas au-dessus du tiroir (${stacking.sheetZIndex}).`
    );
  }

  await page.keyboard.press('Escape');
  await nestedDialog.waitFor({ state: 'hidden', timeout: 5000 });
  await drawer.waitFor({ state: 'visible', timeout: 5000 });
  await page.waitForTimeout(150);
  await page.keyboard.press('Escape');
  if (await drawer.isVisible()) {
    await page.waitForTimeout(150);
    await page.keyboard.press('Escape');
  }
  await drawer.waitFor({ state: 'hidden', timeout: 5000 });

  return {
    trigger: 'Nouvelle propriété > + Créer un nouveau propriétaire',
    buttonIndex: null,
    buttonOccurrence: null,
    kind: 'fenêtre imbriquée',
    metrics,
    stacking,
    centerBelongsToNested,
  };
}

async function runAutomaticInventory() {
  inventoryMode = true;
  const context = await browser.newContext({
    viewport: {
      width: Math.round(1280 / browserZoom),
      height: Math.round(720 / browserZoom),
    },
    deviceScaleFactor: browserZoom,
    colorScheme: 'light',
  });
  const page = await context.newPage();
  page.on('dialog', (dialog) => void dialog.dismiss());
  await login(page);

  const baseline = await page.evaluate(() =>
    Object.fromEntries(
      Array.from({ length: localStorage.length }, (_, index) => {
        const key = localStorage.key(index);
        return [key, key === null ? '' : localStorage.getItem(key) ?? ''];
      })
    )
  );
  const navigationPages = await page.locator('aside nav button').evaluateAll((buttons) =>
    buttons.map((button, navIndex) => ({
      navIndex,
      name: button.innerText.replace(/\s+/g, ' ').trim() || `Page ${navIndex + 1}`,
      routeSteps: [],
    }))
  );
  const discoveredPages = [...navigationPages];
  const navScreenAliases = {
    'tableau de bord': 'dashboard',
    proprietaires: 'owners',
    locataires: 'tenants',
    loyers: 'rents',
    versements: 'disbursements',
    impayes: 'arrears',
    travaux: 'works',
    vacants: 'vacancies',
    rapports: 'reports',
    administration: 'administration',
    parametres: 'settings',
  };
  const registeredScreens = new Set(
    navigationPages.map((item) =>
      navScreenAliases[
        item.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/\s+\d+$/, '')
      ]
    ).filter(Boolean)
  );
  navigationPages.forEach((item) => {
    item.navigationScreen = navScreenAliases[
      item.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/\s+\d+$/, '')
    ];
  });
  const registeredContexts = new Set();
  const registeredTabGroups = new Set();
  const report = [];
  let currentPageReport = null;

  console.log('\nInventaire automatique — pages découvertes :');
  for (const inventoryPage of discoveredPages) console.log(`- ${inventoryPage.name}`);
  console.log('Inventaire des déclencheurs :');

  try {
    for (let pageIndex = 0; pageIndex < discoveredPages.length; pageIndex++) {
      const inventoryPage = discoveredPages[pageIndex];
      await enterInventoryPage(page, baseline, inventoryPage);
      const pageActiveScreen = await getActiveScreen(page);
      if (pageActiveScreen) {
        inventoryPage.activeScreen = pageActiveScreen;
        registeredScreens.add(pageActiveScreen);
      }
      const contextKey = `${pageActiveScreen}:${JSON.stringify(
        inventoryPage.routeSteps.map((step) => [step.buttonLabel, step.buttonOccurrence])
      )}`;
      registeredContexts.add(contextKey);
      const buttons = await getButtonInventory(page);
      const pageReport = {
        page: inventoryPage.name,
        activeScreen: pageActiveScreen,
        buttonsInspected: 0,
        buttons: [],
        surfacesTested: [],
      };
      pageReport.buttons = buttons
        .filter((button) => button.visible)
        .map(({ index, label, occurrence, disabled, opensSurface, surfaceKind }) => ({
          index: index + 1,
          label,
          occurrence: occurrence + 1,
          disabled,
          opensSurface: Boolean(opensSurface),
          surfaceKind: surfaceKind ?? null,
        }));
      currentPageReport = pageReport;
      console.log(
        `\nPage ${inventoryPage.name} — boutons visibles : ${buttons
          .filter((button) => button.visible)
          .map((button) => `${button.index + 1}. ${button.label}${button.disabled ? ' [désactivé]' : ''}`)
          .join(' | ')}`
      );
      let resetBeforeNextButton = false;

      for (const descriptor of buttons) {
        if (!descriptor.visible || descriptor.disabled) continue;
        pageReport.buttonsInspected++;
        if (resetBeforeNextButton) {
          await enterInventoryPage(page, baseline, inventoryPage);
          resetBeforeNextButton = false;
        }

        const matchingButtons = await page.locator(inventoryButtonSelector).evaluateAll((buttons, expectedLabel) =>
          buttons.map((button, index) => {
            const label = (
            button.getAttribute('aria-label') ||
            button.getAttribute('title') ||
            button.innerText ||
            ''
          ).replace(/\s+/g, ' ').trim();
            return { index, label: label || `[bouton sans libellé ${index + 1}]`, disabled: button.disabled || button.getAttribute('aria-disabled') === 'true' };
          }).filter((button) => button.label === expectedLabel)
        , descriptor.label);
        const currentDescriptor = matchingButtons[descriptor.occurrence];
        if (!currentDescriptor || currentDescriptor.disabled) {
          const currentLabels = await getButtonInventory(page);
          throw new Error(
            `Inventaire instable sur ${inventoryPage.name}: le bouton « ${descriptor.label} » (occurrence ${descriptor.occurrence + 1}) est absent ou désactivé après réinitialisation. Boutons présents: ${currentLabels.map((button) => button.label).join(' | ')}`
          );
        }
        const trigger = page.locator(inventoryButtonSelector).nth(currentDescriptor.index);

        const screenBeforeClick = await getActiveScreen(page);
        const beforeState = await trigger.evaluate((button) => ({
          className: button.className,
          ariaSelected: button.getAttribute('aria-selected'),
          ariaPressed: button.getAttribute('aria-pressed'),
        }));
        const beforeGroupState = await getButtonGroupState(page, descriptor.label, descriptor.occurrence);
        await trigger.scrollIntoViewIfNeeded();
        await trigger.click({ timeout: 3000 });
        const surfaceDisplayed = await waitForDisplayedSurface(page);

        if (surfaceDisplayed) {
          const surfaceId = `${inventoryPage.name}-${descriptor.index + 1}-${descriptor.label}`;
          try {
            const metrics = await assertDialogGeometry(page, surfaceId);
            pageReport.surfacesTested.push({
              trigger: descriptor.label,
              buttonIndex: descriptor.index + 1,
              buttonOccurrence: descriptor.occurrence + 1,
              kind: metrics.isSheet ? 'tiroir' : 'fenêtre',
              metrics,
            });
            descriptor.opensSurface = true;
            descriptor.surfaceKind = metrics.isSheet ? 'tiroir' : 'fenêtre';
            const reportButton = pageReport.buttons.find(
              (button) => button.index === descriptor.index + 1
            );
            if (reportButton) {
              reportButton.opensSurface = true;
              reportButton.surfaceKind = descriptor.surfaceKind;
            }
            await closeDisplayedSurface(page);
          } catch (error) {
            const captureName = `${surfaceId}`.replace(/[^a-z0-9_-]+/gi, '-').slice(0, 100);
            const capture = path.join(outputDir, `${captureName}-echec.png`);
            if (!error.capture) await page.screenshot({ path: capture, fullPage: false });
            error.capture = error.capture ?? capture;
            throw error;
          }
          continue;
        }

        resetBeforeNextButton = true;
        const screenAfterClick = await getActiveScreen(page);
        if (screenAfterClick && screenAfterClick !== screenBeforeClick && !registeredScreens.has(screenAfterClick)) {
          registeredScreens.add(screenAfterClick);
          const heading = await page.locator('main h1, main h2:not(.sr-only)').first().textContent().catch(() => null);
          const childPage = {
            navIndex: inventoryPage.navIndex,
            navigationScreen: inventoryPage.navigationScreen,
            name: normalizeLabel(heading ?? '') || screenAfterClick,
            activeScreen: screenAfterClick,
            routeSteps: [
              ...inventoryPage.routeSteps,
              {
                buttonIndex: descriptor.index,
                buttonLabel: descriptor.label,
                buttonOccurrence: descriptor.occurrence,
                activeScreen: screenAfterClick,
              },
            ],
          };
          discoveredPages.push(childPage);
          console.log(`  Page liée découverte : ${childPage.name} (${screenAfterClick})`);
        } else if (screenAfterClick === screenBeforeClick) {
          const routeKey = `${screenAfterClick}:${JSON.stringify([
            ...inventoryPage.routeSteps.map((step) => [step.buttonLabel, step.buttonOccurrence]),
            [descriptor.label, descriptor.occurrence],
          ])}`;
          if (!registeredContexts.has(routeKey)) {
            const afterButton = await page.locator(inventoryButtonSelector).evaluateAll(
              (buttons, expected) => {
                const matches = buttons.flatMap((button, index) => {
                  const label = (
                    button.getAttribute('aria-label') ||
                    button.getAttribute('title') ||
                    button.innerText ||
                    ''
                  ).replace(/\s+/g, ' ').trim();
                  return label === expected.label
                    ? [{
                        index,
                        className: button.className,
                        ariaSelected: button.getAttribute('aria-selected'),
                        ariaPressed: button.getAttribute('aria-pressed'),
                      }]
                    : [];
                });
                return matches[expected.occurrence] ?? null;
              },
              { label: descriptor.label, occurrence: descriptor.occurrence }
            );
            const stateChanged = afterButton && (
              afterButton.className !== beforeState.className ||
              afterButton.ariaSelected !== beforeState.ariaSelected ||
              afterButton.ariaPressed !== beforeState.ariaPressed
            );
            const afterGroupState = await getButtonGroupState(page, descriptor.label, descriptor.occurrence);
            if (stateChanged && isSelectedTabGroup(beforeGroupState, afterGroupState, descriptor.label)) {
              const tabGroupKey = `${screenAfterClick}:${JSON.stringify(
                beforeGroupState.map((button) => button.label)
              )}`;
              if (!registeredTabGroups.has(tabGroupKey)) {
                registeredTabGroups.add(tabGroupKey);
                for (const groupButton of beforeGroupState) {
                  const groupDescriptor = buttons.find(
                    (button) =>
                      button.label === groupButton.label &&
                      button.occurrence === groupButton.occurrence
                  );
                  if (!groupDescriptor) continue;
                  const groupRouteKey = `${screenAfterClick}:${JSON.stringify([
                    ...inventoryPage.routeSteps.map((step) => [step.buttonLabel, step.buttonOccurrence]),
                    [groupDescriptor.label, groupDescriptor.occurrence],
                  ])}`;
                  if (registeredContexts.has(groupRouteKey)) continue;
                  registeredContexts.add(groupRouteKey);
                  const childPage = {
                    navIndex: inventoryPage.navIndex,
                    navigationScreen: inventoryPage.navigationScreen,
                    name: `${inventoryPage.name} · ${groupDescriptor.label}`,
                    activeScreen: screenAfterClick,
                    routeSteps: [
                      ...inventoryPage.routeSteps,
                      {
                        buttonIndex: groupDescriptor.index,
                        buttonLabel: groupDescriptor.label,
                        buttonOccurrence: groupDescriptor.occurrence,
                        activeScreen: screenAfterClick,
                      },
                    ],
                  };
                  discoveredPages.push(childPage);
                  console.log(`  Onglet/état découvert : ${childPage.name}`);
                }
              }
            }
          }
        }
      }

      report.push(pageReport);
      currentPageReport = null;
      console.log(
        `- ${pageReport.page}: ${pageReport.surfacesTested.length} surfaces testées / ouvertes (${pageReport.buttonsInspected} boutons vérifiés)`
      );
    }

    const ownersPage = discoveredPages.find(
      (item) => item.navigationScreen === 'owners' && item.routeSteps.length === 0
    );
    if (!ownersPage) {
      throw new Error("Inventaire imbriqué : page Propriétaires introuvable.");
    }
    const nestedSurface = await assertNestedSurface(page, baseline, ownersPage);
    report.push({
      page: 'Propriétaires — imbrication',
      activeScreen: 'owners',
      buttonsInspected: 1,
      buttons: [
        {
          index: 1,
          label: 'Nouvelle propriété > + Créer un nouveau propriétaire',
          occurrence: 1,
          disabled: false,
          opensSurface: true,
          surfaceKind: 'fenêtre imbriquée',
        },
      ],
      surfacesTested: [nestedSurface],
    });
    console.log(
      "- Propriétaires — imbrication : 1 fenêtre imbriquée vérifiée au-dessus de son tiroir"
    );
  } catch (error) {
    console.error(`Échec de l'inventaire sur ${page.url()}: ${error instanceof Error ? error.message : error}`);
    if (!(error instanceof Error && 'capture' in error)) {
      const capture = path.join(outputDir, 'inventaire-echec.png');
      await page.screenshot({ path: capture, fullPage: false });
      if (error instanceof Error) error.capture = capture;
      console.error(`Capture: ${capture}`);
    } else {
      console.error(`Capture: ${error.capture}`);
    }
    if (currentPageReport && !report.includes(currentPageReport)) {
      report.push(currentPageReport);
    }
    await fs.writeFile(
      path.join(outputDir, 'inventory.json'),
      `${JSON.stringify({
        generatedAt: new Date().toISOString(),
        status: 'échec',
        failure: error instanceof Error ? error.message : String(error),
        requestedViewport: { width: 1280, height: 720 },
        layoutViewport: { width: Math.round(1280 / browserZoom), height: Math.round(720 / browserZoom) },
        browserZoom,
        theme: 'clair',
        pages: report,
        totalSurfacesTested: report.reduce((total, item) => total + item.surfacesTested.length, 0),
      }, null, 2)}\n`
    );
    throw error;
  } finally {
    await context.close();
    inventoryMode = false;
  }

  const inventory = {
    generatedAt: new Date().toISOString(),
    status: 'succès',
    requestedViewport: { width: 1280, height: 720 },
    layoutViewport: { width: Math.round(1280 / browserZoom), height: Math.round(720 / browserZoom) },
    browserZoom,
    theme: 'clair',
    pages: report,
    totalSurfacesTested: report.reduce((total, item) => total + item.surfacesTested.length, 0),
  };
  await fs.writeFile(path.join(outputDir, 'inventory.json'), `${JSON.stringify(inventory, null, 2)}\n`);
  console.log('\nInventaire final — pages et compteurs :');
  for (const item of report) {
    console.log(`- ${item.page}: ${item.surfacesTested.length} surfaces réellement ouvertes`);
  }
  console.log(`Total inventaire: ${inventory.totalSurfacesTested} surfaces réellement ouvertes.`);
}

async function openImportPreview(page) {
  await page.getByRole('button', { name: 'Import Excel' }).click();
  await page.getByRole('button', { name: /Charger l.?exemple de démonstration/ }).click();
  await page.getByText(/Phase 1 : Rapport d.?analyse/i).waitFor();
}

async function assertDialogGeometry(page, targetId) {
  const dialog = page.locator('[data-ui-modal], [data-ui-sheet]').last();
  await dialog.waitFor({ state: 'visible', timeout: 10000 });

  await page.keyboard.press('Shift+Tab');
  const shiftTabFocusTrapped = await dialog.evaluate((element) => element.contains(document.activeElement));
  await page.keyboard.press('Tab');
  const tabFocusTrapped = await dialog.evaluate((element) => element.contains(document.activeElement));
  const metrics = await page.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const viewport = { width: innerWidth, height: innerHeight };
    const footer = element.querySelector('[data-modal-footer], [data-sheet-footer]');
    const footerBox = footer?.getBoundingClientRect();
    const scrollBody = element.querySelector('[data-modal-body], .flex-1.overflow-y-auto');
    return {
      rect: { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height },
      viewport,
      zoom: visualViewport?.scale ?? 1,
      isSheet: element.hasAttribute('data-ui-sheet'),
      contentFits: element.scrollHeight <= element.clientHeight + 1,
      footer: footerBox
        ? { top: footerBox.top, bottom: footerBox.bottom, height: footerBox.height }
        : null,
      focusTrapped: element.contains(document.activeElement),
      focusTrapCycles: Boolean(element.contains(document.activeElement)),
      bodyScrollLocked:
        document.body.getAttribute('data-scroll-locked') === '1' ||
        getComputedStyle(document.body).overflow === 'hidden',
      body: scrollBody
        ? { scrollHeight: scrollBody.scrollHeight, clientHeight: scrollBody.clientHeight }
        : null,
    };
  }, await dialog.elementHandle());

  const { rect, viewport } = metrics;
  if (!inventoryMode) console.log(`${targetId} geometry: ${JSON.stringify(metrics)}`);
  const errors = [];
  if (rect.left < -0.5 || rect.top < -0.5 || rect.right > viewport.width + 0.5 || rect.bottom > viewport.height + 0.5) {
    errors.push(`dialog bounds ${JSON.stringify(rect)} outside ${JSON.stringify(viewport)}`);
  }
  if (metrics.isSheet) {
    if (Math.abs(rect.right - viewport.width) > 1 || Math.abs(rect.top) > 1 || Math.abs(rect.bottom - viewport.height) > 1) {
      errors.push(`sheet is not flush with viewport edges: ${JSON.stringify(rect)}`);
    }
  } else if (metrics.contentFits) {
    const dx = Math.abs((rect.left + rect.right) / 2 - viewport.width / 2);
    const dy = Math.abs((rect.top + rect.bottom) / 2 - viewport.height / 2);
    if (dx > 8 || dy > 8) errors.push(`centering error (${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`);
  }
  if (!metrics.focusTrapped) errors.push('focus is outside the open dialog');
  if (!shiftTabFocusTrapped || !tabFocusTrapped || !metrics.focusTrapCycles) {
    errors.push('focus escaped the dialog while cycling with Tab');
  }
  if (!metrics.bodyScrollLocked) errors.push('background page scroll is not locked');
  if (metrics.footer) {
    if (metrics.footer.top < -0.5 || metrics.footer.bottom > viewport.height + 0.5) {
      errors.push(`footer bounds ${JSON.stringify(metrics.footer)} outside viewport`);
    }
    const actionButtons = dialog.locator('[data-modal-footer] button, [data-sheet-footer] button');
    const count = await actionButtons.count();
    if (count === 0) errors.push('dialog footer has no action buttons');
    for (let i = 0; i < count; i++) {
      const button = actionButtons.nth(i);
      if (!(await button.isVisible())) errors.push(`footer action ${i + 1} is not visible`);
      if (await button.isEnabled()) await button.click({ trial: true });
    }
  }
  const headerActions = dialog.locator('[data-modal-header] button, [data-sheet-header] button, button[aria-label="Fermer"]');
  const headerActionCount = await headerActions.count();
  if (headerActionCount === 0 && !metrics.footer) errors.push('no dialog close/action control found in its header');
  for (let i = 0; i < headerActionCount; i++) {
    const button = headerActions.nth(i);
    if (!(await button.isVisible())) errors.push(`header action ${i + 1} is not visible`);
    if (await button.isEnabled()) await button.click({ trial: true });
  }
  const headerInputs = dialog.locator('[data-modal-header] input, [data-sheet-header] input');
  for (let i = 0; i < await headerInputs.count(); i++) {
    const input = headerInputs.nth(i);
    if (!(await input.isVisible())) errors.push(`header input ${i + 1} is not visible`);
    await input.click({ trial: true });
  }

  if (errors.length) {
    const error = new Error(`${targetId}: ${errors.join('; ')} · ${JSON.stringify(metrics)}`);
    const file = path.join(outputDir, `${targetId}-echec.png`);
    await page.screenshot({ path: file, fullPage: false });
    error.capture = file;
    throw error;
  }
  return metrics;
}

async function openTarget(page, target) {
  await navigate(page, target.page);
  const active = page.locator('main').evaluate((element) => element.scrollTop);
  const scrollTop = await active;
  if (scrollTop < 0) throw new Error('Main scroll position is invalid.');
  const trigger = await target.open(page);
  if (target.isPanel) {
    await page.getByText(/Phase 1 : Rapport d.?analyse/i).waitFor();
    return {
      panel: true,
      viewport: await page.evaluate(() => ({ width: innerWidth, height: innerHeight })),
      zoom: await page.evaluate(() => visualViewport?.scale ?? 1),
    };
  }
  return { metrics: await assertDialogGeometry(page, target.id), trigger };
}

try {
  if (!process.env.DIALOG_INVENTORY_ONLY) {
    for (const viewport of viewports) {
    for (const theme of themes) {
      const context = await browser.newContext({
        viewport: {
          width: Math.round(viewport.width / browserZoom),
          height: Math.round(viewport.height / browserZoom),
        },
        deviceScaleFactor: browserZoom,
        colorScheme: theme === 'sombre' ? 'dark' : 'light',
      });
      const page = await context.newPage();
      page.on('pageerror', (error) => {
        throw new Error(`Page error: ${error.message}`);
      });
      await login(page);

      for (const target of activeTargets) {
        try {
          const opened = await openTarget(page, target);
          const backgroundScrollTop = await page.locator('main').evaluate((element) => element.scrollTop);
          const key = `${target.id}-${viewport.width}x${viewport.height}-${theme}-125`;
          const file = path.join(outputDir, `${key}.png`);
          await page.screenshot({ path: file, fullPage: false });
          results.push({
            target: target.id,
            requestedViewport: viewport,
            layoutViewport: opened.metrics?.viewport ?? opened.viewport,
            theme,
            browserZoom,
            isPanel: Boolean(target.isPanel),
            metrics: opened.metrics ?? null,
            file,
          });
          console.log(`${key}: OK`);
          if (!target.isPanel) {
            if (target.id === 'nouveau-locataire') {
              const tenantDialog = page.locator('[data-ui-modal]').last();
              await page.getByLabel('Nom de famille').fill('Test non enregistré');
              await page.keyboard.press('Escape');
              await page.getByRole('button', { name: 'Continuer la modification' }).waitFor();
              await assertDialogGeometry(page, 'confirmation-modifications-non-enregistrees');
              await page.keyboard.press('Escape');
              await page.waitForTimeout(100);
              if (!(await tenantDialog.isVisible())) {
                throw new Error('The modified form closed after the close confirmation was declined.');
              }

              await page.keyboard.press('Escape');
              await page.getByRole('button', { name: 'Fermer sans enregistrer' }).click();
            } else {
              await page.keyboard.press('Escape');
            }
            await page.waitForTimeout(100);
            await page.locator('[data-ui-modal], [data-ui-sheet]').last().waitFor({ state: 'hidden', timeout: 5000 });
            const bodyScrollRestored = await page.evaluate(
              () =>
                document.body.getAttribute('data-scroll-locked') !== '1' &&
                getComputedStyle(document.body).overflow !== 'hidden'
            );
            if (!bodyScrollRestored) throw new Error(`${target.id}: background scroll lock was not restored.`);
            const restoredScrollTop = await page.locator('main').evaluate((element) => element.scrollTop);
            if (Math.abs(restoredScrollTop - backgroundScrollTop) > 1) {
              throw new Error(`${target.id}: background scroll position jumped after closing.`);
            }
            const restored = await opened.trigger.evaluate((element) => element === document.activeElement);
            if (!restored) throw new Error(`${target.id}: focus was not restored to its opening control.`);
            if (target.id === 'nouveau-locataire' || target.id === 'enregistrer-paiement') {
              await opened.trigger.click();
              const selector = target.id === 'enregistrer-paiement' ? '[data-ui-sheet]' : '[data-ui-modal]';
              const overlaySelector = target.id === 'enregistrer-paiement'
                ? '[data-sheet-overlay]'
                : '[data-modal-overlay]';
              const reopenedDialog = page.locator(selector).last();
              await reopenedDialog.waitFor({ state: 'visible' });
              await page.locator(overlaySelector).click({ position: { x: 4, y: 4 } });
              await reopenedDialog.waitFor({ state: 'hidden', timeout: 5000 });
              const focusRestoredAfterOverlay = await opened.trigger.evaluate(
                (element) => element === document.activeElement
              );
              if (!focusRestoredAfterOverlay) {
                throw new Error(`${target.id}: overlay close did not restore focus.`);
              }
            }
            await navigate(page, target.page);
          }
        } catch (error) {
          const file = error.capture ?? path.join(outputDir, `${target.id}-${viewport.width}x${viewport.height}-${theme}-echec.png`);
          if (!error.capture) await page.screenshot({ path: file, fullPage: false });
          console.error(`${target.id} ${viewport.width}x${viewport.height} ${theme}: ${error.message}`);
          console.error(`Capture: ${file}`);
          throw error;
        }
      }

      await context.close();
    }
    }
  }

  if (!process.env.DIALOG_SKIP_AUTO_INVENTORY) {
    await runAutomaticInventory();
  }
  await fs.writeFile(path.join(outputDir, 'summary.json'), `${JSON.stringify(results, null, 2)}\n`);
  console.log(`Terminé : ${results.length} vérifications de fenêtres en 125 %.`);
} finally {
  await browser.close();
}
