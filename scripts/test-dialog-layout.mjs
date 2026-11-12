import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const outputDir = path.join(scriptDir, '..', 'captures', 'dialog-layout');
const baseUrl = process.env.APP_URL || 'http://127.0.0.1:3000';
const viewports = [
  { width: 1920, height: 900 },
  { width: 1440, height: 900 },
  { width: 1366, height: 650 },
  { width: 1280, height: 720 },
];
const themes = ['clair', 'sombre'];
const browserZoom = 1.25;
const targets = [
  { id: 'nouveau-locataire', page: 'Locataires', open: openNewTenant },
  { id: 'creation-bail', page: 'Locataires', open: openLease },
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
  console.log(`${targetId} geometry: ${JSON.stringify(metrics)}`);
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
      await button.click({ trial: true });
    }
  }
  const headerActions = dialog.locator('[data-modal-header] button, [data-sheet-header] button, button[aria-label="Fermer"]');
  const headerActionCount = await headerActions.count();
  if (headerActionCount === 0 && !metrics.footer) errors.push('no dialog close/action control found in its header');
  for (let i = 0; i < headerActionCount; i++) {
    const button = headerActions.nth(i);
    if (!(await button.isVisible())) errors.push(`header action ${i + 1} is not visible`);
    await button.click({ trial: true });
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

  await fs.writeFile(path.join(outputDir, 'summary.json'), `${JSON.stringify(results, null, 2)}\n`);
  console.log(`Terminé : ${results.length} vérifications de fenêtres en 125 %.`);
} finally {
  await browser.close();
}
