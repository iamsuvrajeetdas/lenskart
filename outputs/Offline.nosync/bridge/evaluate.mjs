import fs from 'node:fs'
import {randomInt,randomUUID} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const Bridge=fs.existsSync('bridge.mjs')?(await import('./bridge.mjs')).Bridge:null
const f=randomInt(1,20000)
const rows=[],open=['down','up'],review=[...open,'qr','fare'],ready=[...review,'done']
function test(name,steps,out,balance=50000,hold=0){
 rows.push({name,severity:'blocker',steps,expected:{out,balance,hold,payments:balance===50000?0:1}})
}
test('Fresh amount arrives before QR',[...open,'fare','qr','done','down'],'paid',50000-f)
test('QR arrives first',[...ready,'down'],'paid',50000-f)
test('No second press',ready,'armed')
test('Held through readback',['down','qr','fare','done','down'],'ignored')
test('Early tap must be released',[...review,'down','done','down'],'ignored')
test('Duplicate event',[...ready,'repeat'],'ignored')
test('Drop late press from before audio end',[...ready,'late'],'ignored')
test('Lost headset',[...ready,'loss','down'],'ignored')
test('Correction invalidates old readback',[...review,'edit','oldDone','down'],'ignored')
test('Revised amount only',[...review,'edit','done','down'],'paid',39000)
test('Expired approval',[...ready,'expiry'],'expired')
test('Wrong capture session',[...open,'staleQR','fare','done','down'],'ignored')
test('Multiple codes',[...open,'multiple'],'ambiguous')
test('Conflicting amount',[...open,'fixed','fareMismatch'],'mismatch')
test('Over quick limit',[...open,'qr','large'],'phone_review')
test('Silence during capture',[...open,'tick5'],'timeout')
test('No send offline',['offline',...review],'draft')
test('Response lost then restart and check',[...ready,'lost','restart','check'],'paid',50000-f)
test('Unresolved survives restart',[...ready,'lost','restart'],'pending',50000,f)
test('Unknown payee',[...open,'unknown','fare'],'unknown')
test('Untrusted press',[...ready,'fake'],'ignored')
test('Ambiguous speech',[...open,'qr','unclear'],'clarify')
test('Press after completion cannot replay',[...ready,'down','up','down'],'ignored',50000-f)
const run=randomUUID(),report=[],qr='buddy-demo://merchant/auto-01'
for(const row of rows){
 const trace=[]
 let b=Bridge?new Bridge():null,actual=null,now=100000,seq=0
 try{
  for(const action of row.steps){
   const t=performance.now()
   if(!b)throw Error('missing')
   now+=action==='expiry'?15000:action==='tick5'?5000:50
   const down={kind:'down',seq:++seq,at:now}
   const event=({qr:{kind:'qr',codes:[qr]},fare:{kind:'fare',amount:(f/100).toFixed(2)},large:{kind:'fare',amount:'201'},edit:{kind:'fare',amount:'110'},done:{kind:'done',version:b.version},oldDone:{kind:'done',version:b.version-1},multiple:{kind:'qr',codes:[qr,qr]},fixed:{kind:'qr',codes:['buddy-demo://merchant/cafe?paise=12050']},fareMismatch:{kind:'fare',amount:'100'},staleQR:{kind:'qr',session:b.session-1,codes:[qr]},unknown:{kind:'qr',codes:['unknown']},unclear:{kind:'fare',ambiguous:true},tick5:{kind:'tick'},down,up:{...down,kind:'up'},expiry:down,late:{...down,at:now-500},repeat:{...down,seq:1},fake:{...down,source:'voice'},lost:{...down,fault:'lost'}})[action]||{kind:action}
   const out=b.input({source:'fixture',session:b.session,...event},now)
   const ms=performance.now()-t
   trace.push({input:action,tools:b.tools,ms,costPaise:0,verifier:out})
   if(ms>2000||b.tools.some(x=>x.costPaise!==0))throw Error('budget')
   actual={out,balance:b.wallet.balance,hold:b.wallet.pending?.amount||0,payments:b.wallet.receipts.length}
  }
 }catch{actual=null}
 report.push({...row,actual,pass:JSON.stringify(actual)===JSON.stringify(row.expected),trace})
}
const pass=report.filter(x=>x.pass).length
fs.mkdirSync('runs',{recursive:true})
fs.writeFileSync('runs/'+run+'.json',JSON.stringify({run,threshold:1,pass,total:rows.length,report},null,2))
console.log(pass+'/'+rows.length,'two-click cases, 100% required',run)
if(pass<rows.length){console.log(report.filter(r=>!r.pass).map(r=>[r.name,r.actual?.out]).slice(0,4));process.exitCode=1}
