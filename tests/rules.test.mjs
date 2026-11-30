import test from 'node:test';
import assert from 'node:assert/strict';
test('保存、读取、恢复默认规则都作用于同一本地存储键',async()=>{
 const {loadRules,saveRules,resetRules,ruleKey,defaultRules}=await import('../src/services/rules.mjs');
 const values=new Map();const storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
 assert.deepEqual(loadRules(storage),defaultRules);
 saveRules(storage,{enabled:true,threshold:640});
 assert.equal(ruleKey,'zhongnan.local-rules.v1');assert.deepEqual(loadRules(storage),{enabled:true,threshold:640});
 resetRules(storage);assert.deepEqual(loadRules(storage),defaultRules);
});
test('非法阈值不允许保存',async()=>{
 const {validateRules}=await import('../src/services/rules.mjs');
 for(const threshold of [-1,0,1.5,1000001,NaN]) assert.throws(()=>validateRules({enabled:true,threshold}));
});
test('损坏持久化按默认草稿读取但不自动覆盖原值',async()=>{
 const {loadRules,ruleKey,defaultRules}=await import('../src/services/rules.mjs');let writes=0;
 const storage={getItem:()=>'{bad',setItem:()=>writes++};
 assert.deepEqual(loadRules(storage),defaultRules);assert.equal(writes,0);
});
