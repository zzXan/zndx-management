import test from 'node:test';
import assert from 'node:assert/strict';
test('参考热力示意含六处热区且坐标位于画布内', async () => {
  const { heatmapDrawing } = await import('../src/data/heatmap-drawing.mjs');
  assert.equal(heatmapDrawing.source,'reference-demo');
  assert.equal(heatmapDrawing.hotspots.length,6);
  for(const point of heatmapDrawing.hotspots) {
    assert.ok(point.x>0 && point.x<340 && point.y>0 && point.y<240);
    assert.ok(point.rx>0 && point.ry>0);
  }
});
