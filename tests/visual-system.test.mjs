import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('统一坐标覆盖十一块面板且底排从导航下方开始', async () => {
  const { panelLayout } = await import('../src/design/layout.mjs');
  assert.equal(panelLayout.length, 11);
  assert.deepEqual(panelLayout.find(p => p.id === 'regions').bounds, [19, 656, 499, 257]);
  assert.equal(new Set(panelLayout.map(p => p.id)).size, 11);
});
test('视觉系统含颜色、字号、间距、圆角与阴影变量', () => {
  const css = fs.readFileSync('src/styles/tokens.css', 'utf8');
  for (const token of ['--space-panel', '--radius-panel', '--shadow-panel', '--font-panel', '--color-panel-border']) assert.ok(css.includes(token), token);
});
