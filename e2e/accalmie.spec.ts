import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const ROUTES = [
  '/#/',
  '/#/crise/nouvelle',
  '/#/calendrier',
  '/#/analyses',
  '/#/rapport',
  '/#/reglages',
  '/#/urgence',
] as const;

test.describe('Accalmie E2E — Local-first, hors ligne, mobile et WCAG 2.2 AA', () => {
  test('parcours crise express, persistance IndexedDB après reload, zéro localStorage et zéro fuite réseau', async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (
        url.startsWith('http://') ||
        url.startsWith('https://')
      ) {
        if (!url.startsWith('http://127.0.0.1:4173')) {
          externalRequests.push(url);
        }
      }
    });

    await page.goto('/#/crise/nouvelle');
    await page.getByRole('radio', { name: /Intensité 7 sur 10/i }).click();
    await page.getByRole('button', { name: /Enregistrer maintenant/i }).click();

    await expect(page.getByRole('heading', { name: /Historique des crises/i })).toBeVisible();
    await expect(page.getByText(/Intensité 7\/10/i)).toBeVisible();

    // Persistance après rechargement complet
    await page.reload();
    await expect(page.getByText(/Intensité 7\/10/i)).toBeVisible();

    // Zéro donnée dans localStorage et zéro requête externe
    const localStorageCount = await page.evaluate(() => window.localStorage.length);
    expect(localStorageCount).toBe(0);
    expect(externalRequests).toEqual([]);

    // Suppression + Undo
    await page.getByRole('button', { name: 'Supprimer' }).click();
    await expect(page.getByText(/Crise supprimée/i)).toBeVisible();
    await page.getByRole('button', { name: /Annuler la suppression/i }).click();
    await expect(page.getByText(/Intensité 7\/10/i)).toBeVisible();
  });

  test('fonctionne hors ligne (saisie express + écran Urgence 15 / 112)', async ({
    page,
    context,
  }) => {
    await page.goto('/#/');
    await expect(page.getByRole('heading', { name: 'Bonjour' })).toBeVisible();
    // Laisse le Service Worker PWA précacher les assets avant coupure réseau
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });

    // Coupure réseau complète
    await context.setOffline(true);

    await page.getByRole('link', { name: /J’ai mal — noter en 15 secondes/i }).click();
    await page.getByRole('radio', { name: /Intensité 8 sur 10/i }).click();
    await page.getByRole('button', { name: /Enregistrer maintenant/i }).click();
    await expect(page.getByText(/Intensité 8\/10/i)).toBeVisible();

    await page.getByRole('link', { name: /Urgence/i }).first().click();
    await expect(page.getByRole('link', { name: /Appeler le 15/i })).toHaveAttribute('href', 'tel:15');
    await expect(page.getByRole('link', { name: /Appeler le 112/i })).toHaveAttribute('href', 'tel:112');

    await context.setOffline(false);
  });

  test('mobile 390×844 : zéro débordement horizontal et cibles principales ≥ 48 px', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    for (const route of ['/#/', '/#/crise/nouvelle', '/#/urgence']) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow, `Débordement horizontal sur ${route}`).toBe(false);
    }

    await page.goto('/#/crise/nouvelle');
    const intensityBox = await page.getByRole('radio', { name: /Intensité 5 sur 10/i }).boundingBox();
    expect(intensityBox?.width ?? 0).toBeGreaterThanOrEqual(48);
    expect(intensityBox?.height ?? 0).toBeGreaterThanOrEqual(48);
  });

  test('audit WCAG 2.2 AA (axe-core) : 0 violation critical ou serious sur les 7 écrans', async ({
    page,
  }) => {
    // Active le Mode repos visuel pour auditer la structure DOM/contrastes déterministes
    await page.goto('/#/reglages');
    const visualSwitch = page.getByRole('switch').first();
    await expect(visualSwitch).toBeVisible();
    await visualSwitch.click();

    for (const route of ROUTES) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      await expect(page.locator('main h1')).toBeVisible();
      await page.waitForTimeout(250);

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();

      const blocking = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      );
      expect(
        blocking,
        `Violations WCAG critical/serious sur ${route}: ${blocking.map((v) => v.id).join(', ')}`,
      ).toEqual([]);
    }
  });

  test('régression visuelle : captures de référence des 7 écrans en 390×844 et 1280×800', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Captures de référence exécutées sur Chromium');

    await page.clock.install({ time: new Date('2026-12-24T12:00:00Z') });

    // Mode repos visuel activé pour un rendu 100 % déterministe
    await page.goto('/#/reglages');
    await page.getByRole('switch').first().click();

    const viewports = [
      { name: 'mobile', width: 390, height: 844 },
      { name: 'desktop', width: 1280, height: 800 },
    ] as const;

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ROUTES) {
        const slug = route === '/#/' ? 'home' : route.replace('/#/', '').replace('/', '-');
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        await expect(page.locator('main h1')).toBeVisible();
        await expect(page).toHaveScreenshot(`${vp.name}-${slug}.png`);
      }
    }
  });
});
