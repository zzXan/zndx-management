/** @typedef {{getItem:(key:string)=>string|null,setItem:(key:string,value:string)=>void}} RuleStorage */
/** @param {RuleStorage} storage */
export function loadRules(storage) { try { const raw=storage.getItem(ruleKey); return raw?validateRules(JSON.parse(raw)):{...defaultRules}; } catch { return {...defaultRules}; } }
/** @param {RuleStorage} storage @param {{enabled:boolean,threshold:number}} rules */
export function saveRules(storage,rules) { const valid=validateRules(rules); storage.setItem(ruleKey,JSON.stringify(valid)); return valid; }
/** @param {RuleStorage} storage */
export function resetRules(storage) { return saveRules(storage,defaultRules); }
export const ruleKey='zhongnan.local-rules.v1';
export const defaultRules={enabled:false,threshold:800};
/** @param {{enabled:boolean,threshold:number}} rules */
export function validateRules(rules){
 if(typeof rules.enabled!=='boolean'||!Number.isSafeInteger(rules.threshold)||rules.threshold<1||rules.threshold>1000000) throw Error('阈值须为1至1000000的整数');
 return {enabled:rules.enabled,threshold:rules.threshold};
}
