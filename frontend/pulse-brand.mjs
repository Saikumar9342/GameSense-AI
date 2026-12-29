import {createBrandConsumer} from './brand-consumer.mjs';

const URL = 'https://anithix-studio.netlify.app/api/brand/v1';
export const fallback = Object.freeze({
  displayName:'Pulse', description:'A gaming desktop prototype for foreground-window detection.',
  iconKey:'gamepad', primaryColor:'#fca0bf', accentColor:'#f9c48a',
  headingFont:'jersey-15', motion:'standard'
});
// Trusted public HTTPS only; no cookies, user identifiers, local state or gameplay data.
// Explicit bounded stream read, fixed origin, redirects disabled; no remote executable content.
export function makePulseConsumer(fetcher = globalThis.fetch) {
  let entry = null;
  return createBrandConsumer({
    productId:'pulse', fallback,
    storage: {getItem:() => entry, setItem:(_key,value)=>{entry=value}},
    fetcher: async (_path,options) => {
      const response = await fetcher(URL,{...options,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
      if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('application/json') || !response.body) throw Error('Brand unavailable');
      const reader=response.body.getReader(); let bytes=0; const pieces=[];
      try {
        while (true) {
          const {done,value}=await reader.read(); if (done) break;
          bytes+=value.byteLength;if(bytes>200000){await reader.cancel();throw Error('Brand too large')}
          pieces.push(value);
        }
      } finally {reader.releaseLock()}
      const data=new Uint8Array(bytes);let offset=0;for(const piece of pieces){data.set(piece,offset);offset+=piece.byteLength}
      return new Response(data,{headers:{'Content-Type':'application/json'}});
    }
  });
}
const consumer = makePulseConsumer();
export async function loadPulseBrand(){return (await consumer.refresh()).product}