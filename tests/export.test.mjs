import test from 'node:test';
import assert from 'node:assert/strict';
import { demoDashboard } from '../src/data/demo-dashboard.mjs';
test('CSV中文BOM且明确演示来源，转义公式及引号', async()=>{
 const {createRegionCsv,csvCell}=await import('../src/services/export.mjs');
 const csv=createRegionCsv(demoDashboard);
 assert.ok(csv.startsWith('\ufeff')); assert.ok(csv.includes('演示数据')); assert.ok(csv.includes('892'));
 assert.equal(csvCell('=1+1'),'"\'=1+1"'); assert.equal(csvCell('a"b'),'"a""b"');
});
test('报表包含完整区域统计和演示声明',async()=>{
 const {createDashboardReport}=await import('../src/services/export.mjs');
 const report=createDashboardReport(demoDashboard);
 assert.equal(report.schema,'zhongnan-dashboard-report/v1');
 assert.equal(report.source,'demo'); assert.equal(report.regions.length,4);
});
