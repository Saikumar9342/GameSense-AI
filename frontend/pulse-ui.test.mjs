import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {UI_ENUMS} from './ui-consumer.mjs';
import {UI_URL,SUPPORTED_UI_FIELDS,projectPulseUi,applyPulseUi,makePulseUiConsumer,validatePulseSnapshot} from './pulse-ui.mjs';
const css=readFileSync(new URL('./index.css',import.meta.url),'utf8');
const fields={density:'Density',radius:'Radius',motion:'Motion',cardStyle:'Card',buttonStyle:'Button',chipStyle:'Chip'};
const selectorNames={density:'density',radius:'radius',motion:'motion',cardStyle:'card',buttonStyle:'button',chipStyle:'chip'};
test('all real supported enum mappings present in actual stylesheet, unsupported families not applied',()=>{
 const root={dataset:{}};
 for(const k of SUPPORTED_UI_FIELDS)for(const v of UI_ENUMS[k]){
   assert.equal(projectPulseUi({[k]:v})[k],v);
   applyPulseUi(root,{[k]:v});
   assert.equal(root.dataset['pulse'+fields[k]],v);
   if(!(k==='motion'&&v==='standard'))assert(css.includes('data-pulse-'+selectorNames[k]+'="'+v+'"'),k+' '+v);
 }
 applyPulseUi(root,{navigation:'mega',inputStyle:'filled',tableStyle:'striped',loadingStyle:'spinner'});
 assert.deepEqual(root.dataset,{});
 assert.throws(()=>projectPulseUi({radius:'url(javascript:bad)'}));
});
test('fixed public read-only endpoint, no cookies, no redirects, projection ignores unsupported valid controls',async()=>{
 const config={density:'spacious',navigation:'rail',buttonStyle:'raised'};
 const consumer=makePulseUiConsumer(async (url,opts)=>{
  assert.equal(url,UI_URL);assert.equal(opts.method,'GET');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
  return new Response(JSON.stringify({schemaVersion:1,revision:1,publishedAt:new Date().toISOString(),products:{pulse:config}}),{headers:{'content-type':'application/json'}});
 });
 assert.deepEqual((await consumer.load()).config,{density:'spacious',buttonStyle:'raised'});
});
test('last validated revision survives stale, invalid, oversized, failed data; offline fallback stays native',async()=>{
 let payload={schemaVersion:1,revision:2,publishedAt:new Date().toISOString(),products:{pulse:{radius:'rounded'}}};
 let response=()=>new Response(JSON.stringify(payload),{headers:{'content-type':'application/json'}});
 const c=makePulseUiConsumer(async ()=>response());assert.equal((await c.load()).revision,2);
 payload={...payload,revision:1};assert.equal((await c.load()).revision,2);
 payload={...payload,revision:3,products:{pulse:{density:'injection'}}};assert.equal((await c.load()).revision,2);
 response=()=>new Response('x'.repeat(16385),{headers:{'content-type':'application/json'}});assert.equal((await c.load()).revision,2);
 response=()=>new Response('',{status:503});assert.equal((await c.load()).revision,2);
 assert.deepEqual((await makePulseUiConsumer(async()=>{throw Error('offline')}).load()).config,{});
});
test('actual local index and renderer remove fake Discord and neural claims, keep safe content entry',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('./renderer.js',import.meta.url),'utf8');
 assert.match(html,/id="discord-login" disabled/);assert(!html.includes('https://'));assert(!html.includes('NEURAL CONFIDENCE'));
 assert(!js.includes('innerHTML'));assert(!js.includes('Math.random'));assert(!js.includes('DISCORD ACCOUNT LINKED'));
 assert.match(js,/textContent/);assert.match(js,/ipcRenderer\.on\('game-update'/);
});
test('forward-compatible unrelated Orbis revisions never invalidate Pulse; unknown IDs and arbitrary data rejected',()=>{
 const snap={schemaVersion:1,revision:4,publishedAt:new Date().toISOString(),products:{
   pulse:{radius:'soft',navigation:'new-native-option'},orbis:{radius:'radius-extra-large',density:'density-super-compact'}
 }};
 assert.deepEqual(validatePulseSnapshot(snap).config,{radius:'soft'});
 assert.throws(()=>validatePulseSnapshot({...snap,products:{...snap.products,evil:{radius:'square'}}}));
 assert.throws(()=>validatePulseSnapshot({...snap,products:{pulse:{radius:'radius-extra-large'}}}));
 assert.throws(()=>validatePulseSnapshot({...snap,products:{orbis:{radius:'https://evil.invalid'}}}));
 assert.throws(()=>validatePulseSnapshot({...snap,products:{orbis:{secret:'not-accepted'}}}));
});