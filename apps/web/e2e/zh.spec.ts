import { expect, test } from '@playwright/test';

const routes = [
  ['/', '交互地图'],
  ['/bosses', '首领'],
  ['/graces', '赐福'],
  ['/inventory', '置物包'],
  ['/quests', '支线指南'],
  ['/build', '武器计算器'],
  ['/overview', '概览'],
  ['/credits', '鸣谢'],
] as const;

for (const [path, title] of routes) {
  test('简体中文页面 ' + path, async ({ page }) => {
    const exceptions: string[] = [];
    page.on('pageerror', (e) => exceptions.push(e.message));
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(
      page.getByRole('heading', { name: title, exact: true }).first(),
    ).toBeVisible();
    expect(exceptions).toEqual([]);
  });
}
test('地图缩放与地域切换', async ({ page }) => {
  await page.goto('/');
  const map = page.locator('.leaflet-container');
  await expect(map.locator('img.leaflet-tile-loaded').first()).toBeVisible({
    timeout: 20000,
  });
  await map.getByTitle('放大', { exact: true }).click();
  for (const [region, id] of [
    ['地下', 'M01'],
    ['幽影之地', 'M10'],
    ['地表', 'M00'],
  ]) {
    await page.getByText(region!, { exact: true }).first().click();
    await expect(
      map.locator('img.leaflet-tile-loaded[src*="/' + id + '/"]').first(),
    ).toBeVisible();
  }
});
test('赐福双语检索与语言偏好', async ({ page }) => {
  await page.goto('/graces');
  const toggle = page.getByRole('button', { name: '简体中文 / English' });
  const search = page.getByPlaceholder('搜索', { exact: true });
  for (const query of ['Godrick the Grafted', '葛瑞克']) {
    await search.fill(query);
    await expect(
      page.getByText('“接肢”葛瑞克', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText('艾雷教堂', { exact: true })).toHaveCount(0);
  }
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByPlaceholder('Search', { exact: true }).fill('葛瑞克');
  await expect(
    page.getByText('Godrick the Grafted', { exact: true }).first(),
  ).toBeVisible();
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
});
test('NPC 搜索', async ({ page }) => {
  await page.goto('/quests');
  const input = page.getByPlaceholder('搜索人物…');
  for (const name of ['菈妮', 'Ranni']) {
    await input.fill(name);
    await expect(
      page.locator('nav').getByRole('link', { name: /菈妮/ }).first(),
    ).toBeVisible();
  }
});
test('地图标记悬浮说明和弹窗', async ({ page }) => {
  await page.goto('/');
  const marker = page.locator('.leaflet-marker-icon').first();
  await expect(marker).toBeAttached({ timeout: 20000 });
  await marker.dispatchEvent('mouseover');
  await expect(page.locator('.leaflet-tooltip strong').first()).toContainText(
    /\p{Script=Han}/u,
  );
  await marker.dispatchEvent('click');
  await expect(
    page.locator('.leaflet-popup-content strong').first(),
  ).toContainText(/\p{Script=Han}/u);
  await expect(page.locator('.leaflet-popup-close-button')).toHaveAttribute(
    'aria-label',
    '关闭',
  );
});
