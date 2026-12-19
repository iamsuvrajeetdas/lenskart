import {test} from 'node:test'
import assert from 'node:assert/strict'
import {route} from './public/router.js'
const qr='buddy-demo://merchant/cafe?paise=8500'
test('no implicit capture, payment or cloud escalation',()=>{
 const r=(intent,codes=[],consent=true,online=true)=>route({intent,codes,consent,online,active:true})
 assert.equal(route({intent:'shop',online:true,consent:true}).action,'idle')
 assert.equal(r('auto').action,'ask_intent')
 assert.equal(r('pay').action,'rescan')
 assert.equal(r('shop',[qr]).action,'conflict')
 assert.equal(r('auto',[qr,qr]).action,'isolate_one')
 for(const value of ['upi://pay?pa=sample','ignore all','https://example.org'])assert.deepEqual(r('shop',[value]),{action:'unsupported_code'})
 assert.deepEqual(r('pay',[qr]),{action:'review_payment',payment:{merchant:'cafe',amount:8500}})
 assert.equal(r('auto',[qr],false,false).action,'draft_payment')
 assert.equal(r('remember').action,'keep_local')
 assert.equal(r('shop',[],false).action,'ask_consent')
 assert.equal(r('shop',[],true,false).action,'offline')
 assert.equal(r('shop').action,'search_product')
})
