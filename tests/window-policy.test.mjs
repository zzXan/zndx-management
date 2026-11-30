import test from 'node:test';
import assert from 'node:assert/strict';
import { createWindowOptions, isTrustedSender } from '../electron/window-policy.mjs';

test('窗口采用 1648 × 928 内容画布且无系统边框', () => {
  const options = createWindowOptions('/app/preload.cjs');
  assert.equal(options.width, 1648);
  assert.equal(options.height, 928);
  assert.equal(options.useContentSize, true);
  assert.equal(options.frame, false);
});
test('渲染进程隔离，禁止 Node 和非沙箱预加载', () => {
  const { webPreferences } = createWindowOptions('/app/preload.cjs');
  assert.equal(webPreferences.contextIsolation, true);
  assert.equal(webPreferences.nodeIntegration, false);
  assert.equal(webPreferences.sandbox, true);
  assert.equal(webPreferences.webSecurity, true);
  assert.equal(webPreferences.preload, '/app/preload.cjs');
});
test('IPC 仅允许当前主框架，不接受子框架或远程页面', () => {
  assert.equal(isTrustedSender('file:///app/dist/index.html', 'file:///app/dist/index.html', true), true);
  assert.equal(isTrustedSender('https://evil.example', 'file:///app/dist/index.html', true), false);
  assert.equal(isTrustedSender('file:///app/dist/index.html', 'file:///app/dist/index.html', false), false);
});
