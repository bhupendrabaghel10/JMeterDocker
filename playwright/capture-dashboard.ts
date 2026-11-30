// capture-dashboard.ts

import { test, expect } from '@playwright/test';

test.setTimeout(120_000);

// Relative Grafana timeframe examples: 30m, 1h, 6h, 12h, 24h, 7d.
const dashboardTimeRange = process.env.DASHBOARD_TIME_RANGE ?? '30m';

function createSafeFilename(title: string, fallback: string): string {
  const safeTitle = title
    .trim()
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 100);

  return `${safeTitle || fallback}.png`;
}

test('CaptureDashboard', async ({ page }, testInfo) => {
  await page.goto('http://localhost:3000/login');

  await page.fill('input[name="user"]', 'admin');
  await page.fill('input[name="password"]', 'admin123');
  await page.click('button[type="submit"]');

  await page.waitForTimeout(3000);

  const dashboardUrl = new URL('http://localhost:3000/d/adx96zr/jmeter');
  dashboardUrl.searchParams.set('from', `now-${dashboardTimeRange}`);
  dashboardUrl.searchParams.set('to', 'now');
  dashboardUrl.searchParams.set('timezone', 'utc');

  await page.goto(dashboardUrl.toString());
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  // Capture the complete dashboard.
  await page.screenshot({
    path: testInfo.outputPath('grafana-dashboard-full-page.png'),
    fullPage: true,
  });

  // Grafana panel containers differ between versions.
  let panels = page.locator('[data-viz-panel-key]');
  if (await panels.count() === 0) {
    panels = page.locator('.react-grid-item');
  }

  await expect(panels.first()).toBeVisible();
  const panelCount = await panels.count();
  const savedTitles = new Set<string>();

  for (let index = 0; index < panelCount; index++) {
    const panel = panels.nth(index);

    await panel.scrollIntoViewIfNeeded();
    await expect(panel).toBeVisible();
    await page.waitForTimeout(1500);

    const titleSelectors = [
      '[data-testid^="panel-header-title"]',
      '[data-testid="panel-title"]',
      '.panel-title',
      '.panel-header h6',
      '[role="heading"]',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
    ];

    let graphTitle = '';
    for (const selector of titleSelectors) {
      const titleLocator = panel.locator(selector).first();
      if (await titleLocator.count()) {
        graphTitle = (await titleLocator.innerText()).trim();
        if (graphTitle) break;
      }
    }

    let filename = createSafeFilename(graphTitle, `grafana-panel-${index + 1}`);
    let uniqueFilename = filename;
    let duplicateNumber = 2;

    while (savedTitles.has(uniqueFilename)) {
      uniqueFilename = filename.replace(/\.png$/, `-${duplicateNumber}.png`);
      duplicateNumber++;
    }
    savedTitles.add(uniqueFilename);

    await panel.screenshot({
      path: testInfo.outputPath(uniqueFilename),
      timeout: 30_000,
    });
  }

  console.log(`Captured ${panelCount} Grafana panels for last ${dashboardTimeRange}.`);
});
