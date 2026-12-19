import {randomUUID,createHash,randomBytes} from 'node:crypto'
import {readFileSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {createServer} from 'node:http'
import {makeLedger} from './server.mjs'
import {products} from './shop.mjs'
import {trace,timed} from './trace.mjs'
import {discover} from './gemini.mjs'
import assert from 'node:assert/strict'
const file=process.argv[2]
const mode=process.argv[3]?.slice(2)
assert.ok(process.argv.length===4&&['--control','--aws','--live','--vertex'].includes(process.argv[3]))
import {makeRecognizer} from './local-label.mjs'
import {recognizeAWS,modelId} from './bedrock.mjs'
import {vertexOptions} from './vertex.mjs'
import {catalog,cheaper} from './carton.mjs'
const key=process.env.GEMINI_API_KEY||process.env.GOOGLE_API_KEY
const image=readFileSync(file)
assert.equal(createHash('sha256').update(image).digest('hex'),'45a28b46e7ae231b90dac067d019e6057ca974a6a12db75626db24728f03498a','Only the reviewed public test image is allowed')
const token=randomBytes(18).toString('hex')
const db=mkdtempSync(tmpdir()+'/bpay-test-')+'/wallet.sqlite'
// Isolated process only. Sampled public prices, no merchant connection.
const source=catalog[0]
products.push(...catalog.map(x=>({...x,store:'BigBasket'})))
const recognize=mode==='control'?await makeRecognizer(image):null
let log=[],wallet,ref,review,evidence,opening,chosen,failure,approved=false,active=false,used=false
async function provider(args){
 try{
  if(mode==='control'){
   const match=await timed('local thumbnail lookup',()=>recognize(Buffer.from(args.data,'base64')))
   evidence.match=match
   return {...match,sources:[],queries:0,usage:{input:0,output:0}}
  }
  if(mode==='aws'){
   evidence.model=modelId
   evidence.calls++
   const g=await timed('Bedrock recognition including CLI',()=>recognizeAWS(args,undefined,stats=>Object.assign(evidence,stats)))
   Object.assign(evidence,g)
   return g
  }
  if(mode==='live'&&!key)throw Error('Gemini key missing')
  const opts=mode==='vertex'?await timed('Vertex ADC',()=>vertexOptions({project:process.env.BPAY_VERTEX_PROJECT,region:'us-central1',signal:args.signal})):{key}
  evidence.model=opts.model||process.env.GEMINI_MODEL||'gemini-3.6-flash'
  const g=await discover(args,{...opts,cartonTest:true,timeoutMs:16500,fetch:async(url,options)=>{
   const search=!!JSON.parse(options.body).tools
   evidence.calls++
   return timed(search?'Gemini Google Search':'Gemini image recognition',async()=>{
    const r=await (opts.fetch||fetch)(url,options)
    const body=await r.arrayBuffer()
    evidence.http.push({status:r.status,step:search?'search':'vision'})
    return new Response(body,{status:r.status})
   })
  }})
  Object.assign(evidence,g)
  return g
 }catch(e){
  failure=/^(?:Bedrock |Vertex |Gemini |Unverified |No supported |No grounded |Invalid Gemini |Incomplete recognition)/.test(e.message)?e.message:'Provider unavailable'
  throw e
 }
}
const ledger=makeLedger(db,Date.now,provider)
const api=(op,x={})=>ledger.dispatch(op,{wallet,...x})
const send=(res,body,type='application/json')=>{res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});res.end(type==='application/json'?JSON.stringify(body):body)}
const page=`<button id="start">Capture product</button><button id="pay" hidden>Approve test purchase</button><output></output>
<script src="/jsQR.js"></script><script type=module>
import {classifyFrame} from '/capture.js'
const photo=await (await fetch('/photo')).blob()
const heap=()=>performance.memory.usedJSHeapSize
const out=document.querySelector('output')
const $=id=>document.getElementById(id)
let t,stages,reviewAt,lastFailure
const measure=async(name,f)=>{const before=heap(),s=performance.now();try{return await f()}finally{stages.push({name,ms:performance.now()-s,heapBefore:before,heapAfter:heap()})}}
const post=(op,payload={})=>measure(op,async()=>{const r=await fetch('/'+op,{method:'POST',headers:{'x-local':'${token}'},body:JSON.stringify(payload)});const v=await r.json();if(!v.ok){lastFailure=v;throw Error(v.error)}return v})
const fail=e=>out.textContent=JSON.stringify({error:e.message,stages,lastFailure,elapsed:performance.now()-t})
$('start').onclick=async()=>{
 t=performance.now();stages=[];out.textContent='';$('start').disabled=true
 try{
 const frame=await measure('click to routed JPEG',()=>classifyFrame(photo,{active:true,intent:'shop',consent:true,online:true}))
 if(frame.action!=='search_product')throw Error('route stopped')
 await post('identify',{data:frame.data});await post('compare');const info=await post('checkout');$('pay').textContent='Approve '+info.name+' for ₹'+info.amount/100+' test credits'
 $('pay').hidden=false;reviewAt=performance.now()
 }catch(e){fail(e)}
}
$('pay').onclick=async()=>{
 const delay=performance.now()-reviewAt;$('pay').hidden=true
 try{await post('approve');const receipt=await post('receipt');out.textContent=JSON.stringify({stages,delay,clickToReceipt:performance.now()-t,receipt});$('start').disabled=false}catch(e){fail(e)}
}
document.body.dataset.ready='yes'
</script>`
const server=createServer(async(req,res)=>{
 const route=req.url
 if(route==='/')return send(res,page,'text/html')
 if(route==='/photo')return send(res,image,'image/png')
 if(['/jsQR.js','/capture.js','/senses.js','/router.js'].includes(route))return send(res,readFileSync('public'+route),'text/javascript')
 if(req.method!=='POST'||req.headers['x-local']!==token){res.writeHead(403);return res.end()}
 if(active)return send(res,{ok:false,error:'busy'})
 active=true
 let body='';for await(const chunk of req)body+=chunk
 try{
 const x=JSON.parse(body)
 if(route==='/identify'){
  if(used&&mode!=='control')throw Error('one trial only')
  used=true
  log=[];wallet=randomUUID();ref=review=chosen=failure=null;approved=false
  evidence={calls:0,http:[],mode,catalog:'snapshot'}
 }
 const result=await trace(log,()=>timed(route.slice(1),async()=>{
  if(route==='/identify'){
   const found=await api('search',{budget:7700,mode:'gemini',consent:true,data:x.data})
   assert.equal(found.category,'milk');evidence.bytes=found.trace.bytes;ref=found.ref
   return {ok:true}
  }
  if(route==='/compare'){
   const {offers,state}=await api('recall',{ref,budget:7699})
   chosen=cheaper(offers,source,evidence.quote)
   assert.ok(chosen);opening=state.balance;assert.equal(opening,50000)
   return {ok:true}
  }
  if(route==='/checkout'){
   const r=await api('checkout',{window:'day',ref,budget:7699,sku:chosen.sku})
   assert.equal(r.review.amount,chosen.amount);assert.equal(r.review.sku,chosen.sku);review=r.review;return {ok:true,name:chosen.name,amount:review.amount}
  }
  if(route==='/approve'){
   assert.ok(review&&!approved)
   const paid=await api('confirm',{...review,approved:true});assert.equal(paid.status,'paid');approved=true
   return {ok:true}
  }
  if(route==='/receipt'){
   assert.ok(approved)
   const r=await api('status',{id:review.id})
   assert.equal(r.state.receipts.length,1);assert.equal(r.state.balance,opening-review.amount)
   return {ok:true,mode,opening,debited:review.amount,remaining:r.state.balance,sku:review.sku,id:review.id,saved:source.amount-review.amount}
  }
  throw Error('unknown operation')
 }))
 send(res,{...result,server:log,evidence})
 }catch(e){
  send(res,{ok:false,error:failure||'No verified match or payment blocked',server:log,evidence})
 }finally{active=false}
})
server.listen(0,'127.0.0.1',()=>console.log(server.address().port))
