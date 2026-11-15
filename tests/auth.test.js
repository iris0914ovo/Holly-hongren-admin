import test from 'node:test';import assert from 'node:assert/strict';
import {authenticate} from '../src/auth.js';
const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
test('signed Access token is scoped to route audience and service identity',async()=>{
 const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk=await crypto.subtle.exportKey('jwk',keys.publicKey);jwk.kid='test-key';
 const original=globalThis.fetch;globalThis.fetch=async()=>({json:async()=>({keys:[jwk]})});
 const env={CF_ACCESS_TEAM_DOMAIN:'team.cloudflareaccess.com',CF_ACCESS_AUD:'root-aud',CF_ACCESS_UPLOAD_AUD:'upload-aud',CF_ACCESS_OWNER_EMAIL:'owner@example.invalid',CF_ACCESS_UPLOAD_SERVICE_NAME:'token-id.access',CF_ACCESS_HOLLY_SERVICE_NAME:'holly-token.access',CF_ACCESS_HOLLY_STORES:'rolecosplay,lemail_wig'};
 const sign=async claims=>{const base=encode({alg:'RS256',kid:'test-key'})+'.'+encode({iss:'https://team.cloudflareaccess.com',exp:Math.floor(Date.now()/1000)+300,...claims});const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(base));return base+'.'+Buffer.from(sig).toString('base64url')};
 try{
   const service=await sign({aud:['upload-aud'],common_name:'token-id.access',sub:''});
   assert.equal((await authenticate(new Request('https://admin.pages.dev/api/import',{headers:{'cf-access-jwt-assertion':service}}),env)).kind,'service');
   const holly=await sign({aud:['upload-aud'],common_name:'holly-token.access',sub:''});
   assert.deepEqual((await authenticate(new Request('https://admin.pages.dev/api/import',{headers:{'cf-access-jwt-assertion':holly}}),env)).stores,['rolecosplay','lemail_wig']);
   await assert.rejects(authenticate(new Request('https://admin.pages.dev/api/import',{headers:{'cf-access-jwt-assertion':holly}}),{...env,CF_ACCESS_HOLLY_STORES:''}));
   await assert.rejects(authenticate(new Request('https://admin.pages.dev/api/stores',{headers:{'cf-access-jwt-assertion':service}}),env));
   const person=await sign({aud:['root-aud'],sub:'owner-sub',email:'owner@example.invalid'});
   assert.equal((await authenticate(new Request('https://admin.pages.dev/api/stores',{headers:{'cf-access-jwt-assertion':person}}),env)).role,'editor');
   await assert.rejects(authenticate(new Request('https://admin.pages.dev/api/import',{headers:{'cf-access-jwt-assertion':person}}),env));
 }finally{globalThis.fetch=original}
});
