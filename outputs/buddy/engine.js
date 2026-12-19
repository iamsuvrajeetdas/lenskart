// Offline training simulator. Only fictional accounts and catalogue items.
const Buddy=(()=>{
'use strict'
const limits=Object.freeze({daily:30000,quick:20000,ttl:15000,bank:100000,cloudPaise:100})
const catalog=Object.freeze([
 Object.freeze({store:'blinkit',sku:'milk',title:'Toned milk · 1 L',price:7500,fee:1000}),
 Object.freeze({store:'amazon',sku:'cable',title:'USB-C cable · 1 m',price:9900,fee:0})
])
const merchants=Object.freeze({'auto-01':'Ramesh Auto',cafe:'Station Café',blinkit:'Blinkit demo',amazon:'Amazon demo'})
const ops='link fund pay buy ask edit finished confirm phone disconnect cancel offline online sync restart balance'.split(' ')
const safeOp=op=>ops.includes(op)?op:'unsupported'
const clone=o=>JSON.parse(JSON.stringify(o))
const day=t=>Math.floor((t+19800000)/86400000)
const sum=a=>a.reduce((n,r)=>n+r.amount,0)
const spent=(s,t)=>sum(s.receipts.filter(x=>x.day===day(t)))
const paise=n=>Number.isSafeInteger(n)&&n>0&&n<=limits.bank
function parse(v){
 if(typeof v!=='string'||!/^\d{1,6}(?:\.\d{1,2})?$/.test(v))return null
 const [a,b='']=v.split('.'), n=100*Number(a)+Number(b.padEnd(2,'0'))
 return Number.isSafeInteger(n)&&n>0?n:null
}
function quote(store,sku,qty){
 const item=catalog.find(x=>x.store===store&&x.sku===sku)
 if(!item||!Number.isSafeInteger(qty)||qty<1||qty>50)return null
 return {target:store,sku,qty,amount:item.price*qty+item.fee,fixed:true}
}
function resolve(qr,amount){
 if(typeof qr!=='string'||qr.length>100)return 'unknown'
 const match=/^buddy-demo:\/\/merchant\/(auto-01|cafe)(?:\?paise=(\d{1,6}))?$/.exec(qr)
 if(!match)return 'unknown'
 const fixed=match[2]!==undefined,n=fixed?Number(match[2]):parse(amount)
 if(!paise(n))return 'invalid'
 if(fixed&&amount!==undefined&&amount!==''&&parse(amount)!==n)return 'mismatch'
 return {target:match[1],amount:n,fixed}
}
function init(){
 return {linked:false,online:true,bank:limits.bank,balance:0,revision:0,loads:[],receipts:[],proposal:null,pending:null}
}
function trusted(p){
 if(!p||!paise(p.amount)||!Number.isSafeInteger(p.revision)||p.revision<1)return false
 if(p.sku!==undefined)return quote(p.target,p.sku,p.qty)?.amount===p.amount
 return ['auto-01','cafe'].includes(p.target)
}
function valid(s){
 try{
  const seen=new Set(),days=new Map()
  if(!Number.isSafeInteger(s.revision)||s.revision<0||typeof s.online!=='boolean'||typeof s.linked!=='boolean')return false
  if(!s.linked&&(s.loads.length||s.receipts.length||s.pending||s.proposal))return false
  if(!s.loads.every(x=>paise(x.amount))||s.bank!==limits.bank-sum(s.loads)||s.balance!==sum(s.loads)-sum(s.receipts)||s.balance<0||s.bank<0)return false
  for(const r of s.receipts){
   if(!trusted(r)||seen.has(r.revision)||r.revision>s.revision||!Number.isInteger(r.day))return false
   seen.add(r.revision)
   days.set(r.day,(days.get(r.day)||0)+r.amount)
   if(days.get(r.day)>limits.daily)return false
  }
  const p=s.pending||s.proposal
  if(s.pending&&s.proposal)return false
  if(p&&(!trusted(p)||seen.has(p.revision)||p.revision!==s.revision||p.amount>s.balance))return false
  if(s.pending&&(!['success','decline'].includes(p.outcome)||!Number.isInteger(p.day)))return false
  return true
 }catch{return false}
}
// Policy is separate from parsing, spoken output and user-supplied text.
function eligibility(s,p,t){
 if(!s.linked)return 'unlinked'
 if(s.pending)return 'pending'
 if(!trusted(p))return 'invalid'
 if(p.amount>s.balance)return 'wallet_low'
 if(spent(s,t)+p.amount>limits.daily)return 'daily_limit'
 return null
}
function guard(s,e,t){
 if(e.actor!=='owner')return 'denied'
 if(!s.online)return 'offline_only'
 if(s.pending)return 'pending'
 if(e.op==='link')return s.linked?'already_linked':null
 if(!s.linked)return 'unlinked'
 if(e.op==='fund'){
  const n=parse(e.amount)
  return !n?'invalid':n>s.bank?'bank_low':null
 }
 if(!['confirm','phone'].includes(e.op))return 'denied'
 const p=s.proposal
 if(!p)return 'no_review'
 if(p.revision!==e.revision)return 'stale'
 if(!Number.isFinite(p.ready))return 'unarmed'
 if(t<p.ready||t-p.ready>=limits.ttl)return 'expired'
 if(p.amount>limits.quick&&e.op!=='phone')return 'phone_required'
 return eligibility(s,p,t)
}
function checkBudget(rows,ms){
 return Number.isFinite(ms)&&ms>=0&&ms<=2000&&rows.length>0&&rows.every(y=>y.costPaise===0&&Number.isFinite(y.ms)&&y.ms>=0&&y.verifier)&&rows.reduce((n,r)=>n+r.costPaise,0)<limits.cloudPaise
}
function run(input,e,t=Date.now()){
 const trace=[],op=safeOp(e.op)
 function tool(name,fn){
  const start=performance.now()
  const result=fn()
  trace.push({input:{op,source:e.actor==='owner'?'manual':'proposal',online:!!input.online,amountSupplied:e.amount!==undefined},tool:name,ms:performance.now()-start,costPaise:0,verifier:typeof result==='string'?result:result===false?'rejected':'ok'})
  return result
 }
 if(!Number.isSafeInteger(t)||!tool('verify.journal',()=>valid(input)))throw Error('invalid journal')
 const s=clone(input)
 function settle(){
  const p=s.pending
  if(!p)return 'nothing_pending'
  if(!s.online||e.fault==='unknown')return 'pending'
  if(p.outcome==='decline'){s.pending=null;return 'declined'}
  const ok=tool('guard.receipt',()=>trusted(p)&&p.amount<=s.balance&&!s.receipts.some(r=>r.revision===p.revision)&&sum(s.receipts.filter(r=>r.day===p.day))+p.amount<=limits.daily)
  if(!ok)return 'pending'
  // One transfer record represents both equal legs. Views are derived from it.
  s.balance-=p.amount
  s.receipts.push(p)
  s.pending=null
  return p.sku?'ordered':'paid'
 }
 function propose(data){
  if(s.pending)return "pending"
  s.proposal=null
  if(typeof data==='string')return data
  const p={...data,revision:++s.revision}
  delete p.ready
  const denial=tool('guard.proposal',()=>eligibility(s,p,t))
  if(denial)return denial
  if(!s.online){s.draft=p;return 'draft'}
  s.draft=null;s.proposal=p
  return p.amount>limits.quick?'phone_review':'review'
 }
 function dispatch(){
  if(e.actor!=='owner'&&!['balance','ask','pay','buy','edit','cancel'].includes(op))return 'denied'
  if(['link','fund','confirm','phone'].includes(op)){
   const deny=tool('guard.write',()=>guard(s,e,t))
   if(deny){if(deny==='expired')s.proposal=null;return deny}
   if(op==='link'){s.linked=true;return 'linked'}
   if(op==='fund'){
    const amount=parse(e.amount)
    s.bank-=amount;s.balance+=amount;s.loads.push({amount,at:t})
    s.proposal=null;return 'funded'
   }
   if(e.fault==='storage'){s.proposal=null;return 'storage_failed'}
   const {ready,...p}=s.proposal
   s.proposal=null
   // Mock outcome is stored atomically with the hold, never sent to a bank.
   s.pending={...p,day:day(t),at:t,outcome:e.fault==='decline'?'decline':'success'}
   if(['lost','decline'].includes(e.fault))return 'pending'
   return tool('ledger.settle',settle)
  }
  switch(op){
   case 'balance':return 'balance'
   case 'ask':return 'private'
   case 'sync':return tool('ledger.status',settle)
   case 'restart':s.proposal=null;return 'restored'
   case 'cancel':case 'disconnect':s.proposal=null;s.draft=null;return 'cancelled'
   case 'offline':case 'online':s.online=op==='online';s.proposal=null;return op
   case 'pay':return propose(tool('resolve.qr',()=>resolve(e.qr,e.amount)))
   case 'buy':{
    if(!Number.isSafeInteger(e.qty)||e.qty<=0||e.qty>50)return propose('invalid')
    return propose(tool('store.quote',()=>quote(e.store,e.sku,e.qty))||'unsupported')
   }
   case 'edit':{
    const p=s.proposal
    if(!p)return 'no_review'
    if(p.fixed)return propose('mismatch')
    return propose({...p,amount:parse(e.amount)})
   }
   case 'finished':
    if(!s.proposal||s.proposal.revision!==e.revision||s.proposal.ready!==undefined)return 'stale'
    s.proposal.ready=t;return 'armed'
   default:return 'denied'
  }
 }
 const code=tool('wallet.'+op,dispatch)
 if(!tool('verify.conservation',()=>valid(s)))throw Error('inconsistent transfer')
 const hold=s.pending?.amount||0
 return {state:s,trace,view:{code,revision:s.revision,bank:s.bank,balance:s.balance,merchant:sum(s.receipts),spent:spent(s,t),payments:s.receipts.length,orders:s.receipts.filter(x=>x.sku).length,hold,estimate:s.balance-hold,online:s.online,notice:hold?'Pending. Do not pay again.':''}}
}
return Object.freeze({init,run,valid,checkBudget,limits,merchants,catalog,safeOp,parse})
})()
if(typeof module!=='undefined')module.exports=Buddy
