import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraSource, validateCameraSettings, videoExtensions } from '../electron/camera-settings.mjs';

test('RTSP credentials round-trip reserved and Unicode characters without being embedded in the address field', () => {
  const settings = validateCameraSettings({ address: 'rtsp://127.0.0.1:8554/live?channel=1', username: 'a@b', password: '例:/#%? ' });
  assert.equal(cameraSource(settings), 'rtsp://a%40b:%E4%BE%8B%3A%2F%23%25%3F%20@127.0.0.1:8554/live?channel=1');
  assert.equal(cameraSource(validateCameraSettings({ address: 'rtsps://example.test/live', username: '', password: '' })), 'rtsps://example.test/live');
});
test('unsafe camera values are rejected', () => {
  const base = {address:'rtsp://localhost/live',username:'user',password:''};
  for (const overrides of [{address:'https://localhost'}, {address:'rtsp://a:b@localhost'}, {address:'rtsp://localhost/a\\b'}, {address:'rtsp://localhost/a#b'}, {address:'rtsp://localhost:99999/a'}, {address:'rtsp://localhost/a\nb'}, {username:'',password:'secret'}, {password:'a\nb'}, {password:'\ud800'}, {extra:true}]) {
    assert.throws(() => validateCameraSettings({...base,...overrides}));
  }
});
test('录像筛选包含常用容器格式', () => {
  for (const ext of ['mp4','avi','mkv','mov','wmv','flv','webm','m4v','mpg','mpeg','ts','m2ts','3gp']) assert.ok(videoExtensions.includes(ext));
});
