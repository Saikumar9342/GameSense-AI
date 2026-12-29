import { PRODUCT_IDS,UI_ENUMS,MAX_UI_CHARS } from './ui-consumer.mjs';
export const UI_URL = 'https://studio.anithix.com/api/ui/v1';
export const SUPPORTED_UI_FIELDS = Object.freeze(['density','radius','motion','cardStyle','buttonStyle','chipStyle']);
const attrs={density:'pulseDensity',radius:'pulseRadius',motion:'pulseMotion',cardStyle:'pulseCard',buttonStyle:'pulseButton',chipStyle:'pulseChip'};
const map = v => v!==null && typeof v==='object' && !Array.isArray(v) && [Object.prototype,null].includes(Object.getPrototypeOf(v));
function shape(v) {
  if(!map(v)||Object.keys(v).length>Object.keys(UI_ENUMS).length)throw Error('Invalid UI product map');
  for(const [key,value] of Object.entries(v))if(!Object.hasOwn(UI_ENUMS,key)||typeof value!=='string'||!/^[a-z0-9-]{1,40}$/.test(value))throw Error('Invalid UI enum shape');
}
export function projectPulseUi(config) {
  shape(config);
  // Validate exact values only for the fields the installed Pulse UI actually implements.
  // Unrelated future v1 values in known fields must not break this local product.
  for(const k of SUPPORTED_UI_FIELDS)if(Object.hasOwn(config,k)&&!UI_ENUMS[k].includes(config[k]))throw Error('Unsupported Pulse UI value');
  return Object.freeze(Object.fromEntries(SUPPORTED_UI_FIELDS.filter(k=>Object.hasOwn(config,k)).map(k=>[k,config[k]])));
}
export function validatePulseSnapshot(v) {
  const keys=['schemaVersion','revision','publishedAt','products'];
  if(!map(v)||Object.keys(v).length!==4||keys.some(k=>!Object.hasOwn(v,k))||v.schemaVersion!==1||
    !Number.isSafeInteger(v.revision)||v.revision<1||typeof v.publishedAt!=='string'||
    !/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{3}Z$/.test(v.publishedAt)||
    !Number.isFinite(Date.parse(v.publishedAt))||new Date(v.publishedAt).toISOString()!==v.publishedAt||
    !map(v.products)||Object.keys(v.products).some(id=>!PRODUCT_IDS.includes(id))||
    JSON.stringify(v).length>MAX_UI_CHARS)throw Error('Invalid UI snapshot');
  // Enforce bounded known keys and plain enum strings for every product, but no
  // unrelated product's enum values are interpreted or retained by Pulse.
  for(const other of Object.values(v.products))shape(other);
  return {revision:v.revision,publishedAt:v.publishedAt,config:projectPulseUi(v.products.pulse||{})};
}
export function applyPulseUi(root,config) {
  const next=projectPulseUi(config);
  for(const k of SUPPORTED_UI_FIELDS){
    if(Object.hasOwn(next,k))root.dataset[attrs[k]]=next[k];
    else delete root.dataset[attrs[k]];
  }
  return next;
}
export function makePulseUiConsumer(fetcher=globalThis.fetch,now=()=>Date.now()) {
  let last={revision:0,config:Object.freeze({}),source:'fallback'};
  let pending;
  async function load() {
    if(pending)return pending;
    pending=(async()=>{
      const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),3500);
      try {
        const res=await fetcher(UI_URL,{method:'GET',headers:{Accept:'application/json'},credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:ctrl.signal,cache:'no-cache'});
        if(!res.ok||!res.headers.get('content-type')?.toLowerCase().includes('application/json')||!res.body)throw Error('UI unavailable');
        const reader=res.body.getReader();let n=0;const chunks=[];
        try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>MAX_UI_CHARS){await reader.cancel();throw Error('UI too large')}chunks.push(value)}}
        finally{reader.releaseLock()}
        const bytes=new Uint8Array(n);let pos=0;for(const x of chunks){bytes.set(x,pos);pos+=x.byteLength}
        const snap=validatePulseSnapshot(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
        if(snap.revision<last.revision||Date.parse(snap.publishedAt)>now()+300000)throw Error('UI revision invalid');
        const config=snap.config;
        if(snap.revision===last.revision&&JSON.stringify(config)!==JSON.stringify(last.config))throw Error('Conflicting revision');
        last={revision:snap.revision,config,source:'network'};
        return last;
      }catch{return {...last,source:last.revision?'memory':'fallback'}}
      finally{clearTimeout(timer)}
    })();
    try{return await pending}finally{pending=undefined}
  }
  return {load};
}
const consumer=makePulseUiConsumer();
export async function loadPulseUi(){return (await consumer.load()).config}