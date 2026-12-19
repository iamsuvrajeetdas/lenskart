import {installShopping} from './shopping.js'
let stopShopping
import {localAsk} from './context.js'
import {answer} from './assistant.js'
import {openJournal} from './journal.js'
import {scan,listen,speak,parseFare,readFile} from './senses.js'
const $=id=>document.getElementById(id),sheet=$('sheet'),action=$('action')
const names={shop:'Demo shop','auto-01':'Ramesh Auto',cafe:'Station Café'}
const money=n=>'₹'+(n/100).toLocaleString('en-IN',{minimumFractionDigits:n%100?2:0})
const date=t=>new Date(t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})
const online=()=>navigator.onLine&&!$('offline').checked
const lang=()=>$('lang').value
const id=()=>crypto.randomUUID()
let journal,data,locked=false,broken=false,connected=false,seq=0,timer,stopCamera,stopMic,stopAudio,begin,tries=0,recheck
function stamp(label){
 const row=document.createElement('div')
 row.className='row'
 row.textContent=label+' · '+Math.round(performance.now()-begin)+' ms'
 $('timings').append(row)
}
function start(){
 begin=performance.now();$('timings').replaceChildren();stamp('Started')
}
function notice(text,label,fn){
 const el=$('notice');el.hidden=!text;el.textContent=text
 if(label){let b=document.createElement('button');b.textContent=label;b.onclick=fn;el.append(b)}
}
function clear(){
 seq++;stopShopping?.();clearInterval(timer);stopCamera?.();stopMic?.();stopAudio?.()
 stopCamera=stopMic=stopAudio=null
}
function close(){if(!locked){clear();sheet.close()}}
$('close').onclick=close
sheet.oncancel=e=>{e.preventDefault();close()}
function button(text,fn){
 action.disabled=!fn;action.textContent=text;action.onclick=fn||null
}
function alt(text,fn){
 $('back').hidden=false;$('back').textContent=text;$('back').onclick=fn
}
function show(type,title,hint){
 clear()
 for(const key of ['entry','video','qr','back','question']) $(key).hidden=true
 $('type').textContent=type;$('title').textContent=title;$('hint').textContent=hint
 $('info').textContent='';button('Done',close)
 if(!sheet.open)sheet.showModal()
 return seq
}
function tab(key){
 for(const el of document.querySelectorAll('section'))el.hidden=el.id!==key
 for(const b of document.querySelectorAll('[data-tab]'))b.classList.toggle('selected',b.dataset.tab===key)
 window.scrollTo(0,0)
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab))
$('all').onclick=()=>tab('activity')
function receipt(r,fresh=false){
 show('DEMO RECEIPT',fresh?'Payment complete':'Payment details',names[r.merchant]+' · '+date(r.at))
 $('info').textContent='Wallet debit   −'+money(r.amount)+'\nMerchant credit   +'+money(r.amount)+'\nReference   '+r.id
 if(fresh&&$('voice').checked)stopAudio=speak(lang()==='hi-IN'?'डेमो भुगतान सफल':'Demo payment complete.',lang(),()=>{})
}
function block(){
 broken=true;locked=false;close();render()
 notice('Wallet locked. Storage failed or another tab changed the journal. Reload to check your balance before trying again.','Reload',()=>location.reload())
}
function render(){
 const s=data?.state,p=data?.pending,d=data?.draft,live=online()&&connected
 $('sync').textContent=live?'Online':'Offline';$('sync').classList.toggle('warn',!live)
 $('balanceLabel').textContent=p?'Last confirmed':live?'Wallet balance':'Last synced balance'
 $('balance').textContent=s&&!broken?money(s.balance):'—'
 $('spent').textContent=s?money(s.spent)+' of ₹300 spent today':'₹300 daily limit'
 for(const k of ['shop','add','auto','cafe','scan','file'])$(k).disabled=broken||locked||!s||!!p
 $('ask').disabled=locked||!s||broken
 $('add').disabled||=!online()
 $('sync').disabled=broken||locked
 $('offline').disabled=locked
 $('close').disabled=locked
 if(!s)return
 $('storage').textContent='Encrypted local journal · Last sync '+date(data.syncedAt)
 const items=[...s.receipts,...s.loads].sort((a,b)=>b.at-a.at)
 for(const key of ['recent','rows']){
  const target=$(key);target.replaceChildren()
  for(const r of items.slice(0,key==='recent'?3:items.length)){
   const el=document.createElement(r.merchant?'button':'div')
   el.className='row'
   const label=document.createElement('span'),detail=document.createElement('small'),value=document.createElement('b')
   label.textContent=r.merchant?names[r.merchant]:'Credits added'
   detail.textContent=date(r.at);label.append(detail)
   value.textContent=(r.merchant?'−':'+')+money(r.amount)
   el.append(label,value);if(r.merchant)el.onclick=()=>receipt(r)
   target.append(el)
  }
  if(!items.length)target.textContent='₹500 loaded from your demo bank.'
 }
 if(p){
  notice((p.merchant==='fund'?'Top-up':names[p.merchant])+' · '+money(p.amount)+' pending. Do not repeat.'+(p.merchant==='fund'?'':'\nEstimated remaining '+money(s.balance-p.amount))+'\nLast sync '+date(data.syncedAt),online()?'Check status':'Reconnect',reconnect)
 }else if(d)notice('Draft · '+names[d.merchant]+' · '+money(d.amount)+' · Nothing sent.',online()?'Review again':'Reconnect',()=>online()?review(d):reconnect())
 else if(!live)notice('Offline · Last confirmed '+date(data.syncedAt)+'. You can save a draft.')
 else notice('')
}
async function save(patch){
 const next={...data,...patch}
 try{await journal.save(next);data=next}catch(e){block();throw e}
}
async function api(op,payload={}){
 if(!online())throw Error('offline')
 const res=await fetch('/api/'+op,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,wallet:journal.wallet}),signal:AbortSignal.timeout(8000)})
 const out=await res.json()
 if(!res.ok||!out.state)throw Error('unavailable')
 connected=true;return out
}
function lock(value){locked=value;render()}
async function settle(out,p){
 const entry=[...out.state.receipts,...out.state.loads].find(r=>r.id===p.id)
 if(entry&&(entry.amount!==p.amount||(entry.merchant||'fund')!==p.merchant))throw Error('Mismatch')
 if(!entry&&out.status!=='declined')return false
 await save({state:out.state,syncedAt:Date.now(),pending:null,draft:null})
 return entry||null
}
async function sync(){
 if(locked||broken||!data||sheet.open)return
 clearTimeout(recheck)
 const p=data.pending
 lock(true)
 let resolved
 try{
  const out=await api(p?'status':'state',p?{id:p.id}:{})
  if(p)resolved=await settle(out,p)
  else await save({state:out.state,syncedAt:Date.now()})
 }catch{connected=false}
 if(broken)return
 lock(false)
 if(!data.state)notice('Connect to the wallet server once to load your demo credits.','Retry',sync)
 if(resolved)notice('Confirmed once · '+money(p.amount)+' · '+(names[p.merchant]||'Top-up'),resolved.merchant?'Receipt':'Activity',()=>resolved.merchant?receipt(resolved):tab('activity'))
 if(resolved===null)notice('Transfer declined. Reservation released.')
 if(data.pending&&online()&&tries++<4)recheck=setTimeout(sync,1500*2**tries)
}
function reconnect(){
 $('offline').checked=false;localStorage.removeItem('demoOffline');tries=0;sync()
}
$('sync').onclick=reconnect
$('offline').onchange=()=>{
 localStorage.setItem('demoOffline',$('offline').checked?'1':'0')
 if(online())reconnect();else render()
}
window.addEventListener('online',()=>{tries=0;sync()})
window.addEventListener('offline',()=>{if(!locked)close();render()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!locked)close()})
function problem(msg){
 show('REVIEW REQUIRED','Payment stopped',msg)
}
async function transfer(p,token,phone=false){
 if(locked||broken||!online())return problem('Reconnect and review again.')
 const funding=p.merchant==='fund'
 lock(true);show('PROCESSING','Checking…','Please wait for a confirmed result.')
 button('Checking…');stamp('Approval')
 const wait=setTimeout(()=>{$('hint').textContent='Still checking. Do not repeat this transfer.'},2000)
 try{
  await save({pending:p,draft:null});stamp('Reservation stored')
  const out=await api(funding?'fund':'confirm',{...p,token,phone})
  if(!funding&&$('lost').checked&&out.ok){
   $('lost').checked=false;$('offline').checked=true;localStorage.setItem('demoOffline','1')
   throw Error('Simulated lost reply')
  }
  stamp('Server result')
  const r=await settle(out,p)
  if(r===false)throw Error('Pending')
  if(!r)problem(out.error||'Transfer declined.')
  else if(funding)show('DEMO BANK','Credits added',money(r.amount)+' transferred to your wallet.')
  else receipt(r,true)
  stamp('Result displayed')
 }catch{
  if(!broken){
   connected=false
   show('AWAITING CONFIRMATION','Transfer pending','Do not pay again. Check the original reference when you reconnect.')
   $('info').textContent=p.id
   button('Check status',()=>{close();reconnect()})
  }
 }finally{clearTimeout(wait);if(!broken){lock(false);if(data.pending&&online()){tries=0;recheck=setTimeout(sync,2500)}}}
}
async function review(d){
 if(locked||broken||data.pending)return
 const {merchant,amount}=d
 if(!names[merchant]||!(amount>0))return problem('Check the merchant and amount.')
 const p={id:id(),merchant,amount}
 const ticket=show('PAYMENT','Checking details…',names[merchant]+' · '+money(amount))
 button('Please wait');lock(true)
 let out
 try{
  out=await api('prepare',p)
  await save({state:out.state,syncedAt:Date.now(),draft:null})
 }catch{
  if(broken)return
  connected=false
  await save({draft:d})
  lock(false)
  show('OFFLINE','Draft saved','Nothing was sent for payment. Review again when connected.')
  return
 }
 lock(false)
 if(ticket!==seq||document.hidden||!online())return close()
 if(!out.ok||!out.token)return problem(out.error||'Start a new review.')
 stamp('Payee and limits checked')
 const phone=amount>20000
 const turn=show(phone?'PHONE REVIEW · SIMULATED':'CONFIRM PAYMENT',names[merchant],phone?'Above the ₹200 glasses limit. Review on this phone.':'Check the recipient and amount.')
 const amt=document.createElement('strong');amt.textContent=money(amount)
 $('info').append(amt,document.createTextNode('\nBalance after payment   '+money(data.state.balance-amount)))
 if(!d.fixed)alt('Change amount',()=>enter(merchant,amount))
 else alt('Cancel',close)
 button('Reading details…')
 function arm(ok){
  if(seq!==turn||document.hidden)return
  if(!ok)$('hint').textContent=(phone?'Phone review required. ':'')+'Review on screen. Audio is off or unavailable.'
  stamp('Approval enabled')
  const until=performance.now()+15000
  let pressed=false
  action.onpointerdown=()=>{pressed=true}
  function update(){
   const left=Math.ceil((until-performance.now())/1000)
   if(left<=0){problem('Approval expired. No payment sent.');return}
   button((phone?'Approve on phone':'Pay '+money(amount))+' · '+left+'s',e=>{
    if(turn!==seq||locked||document.hidden||performance.now()>=until||(e.detail&&!pressed))return
    action.onpointerdown=null
    transfer(p,out.token,phone)
   })
  }
  update();timer=setInterval(update,250)
 }
 if($('voice').checked)stopAudio=speak(lang()==='hi-IN'?names[merchant]+', '+amount/100+' रुपये।':names[merchant]+', '+amount/100+' rupees.',lang(),arm)
 else arm(false)
}
function enter(merchant,amount=null,msg=''){
 const funding=merchant==='fund'
 const turn=show(funding?'DEMO BANK':'PAYMENT',funding?'Add credits':names[merchant],msg||(funding?'Available in demo bank · '+money(data.state.bank):'Enter your fare or speak the amount.'))
 $('entry').hidden=false;$('mic').hidden=funding
 const field=$('amount')
 field.value=amount?String(amount/100):''
 const next=()=>{
  if(seq!==turn||locked)return
  const n=parseFare(field.value)
  if(!n||n>100000){$('hint').textContent='Enter a valid amount from ₹0.01 to ₹1,000.';return}
  if(!funding)return review({merchant,amount:n})
  show('SIMULATED TOP-UP','Add '+money(n)+'?','Transfer from your demo bank to B Pay.')
  button('Confirm top-up',()=>transfer({id:id(),merchant:'fund',amount:n}))
 }
 button(funding?'Review top-up':'Review payment',next)
 field.onkeydown=e=>{if(e.key==='Enter')next()}
 field.oninput=()=>stopMic?.()
 $('mic').onclick=()=>{
  stopMic?.();$('hint').textContent='Listening on this device…'
  stopMic=listen(lang(),text=>{
   if(seq!==turn)return
   if(/^(cancel( karo)?|रद्द करो)$/i.test(text))return close()
   const n=parseFare(text)
   if(n){field.value=String(n/100);next()}else $('hint').textContent='Please type the amount to confirm it.'
  },msg=>{if(seq===turn)$('hint').textContent=msg})
 }
 field.focus()
}
function picked(q,fare){
 if(!q)return problem('Unrecognised QR. Use a B Pay test code from Demo lab.')
 stamp('QR decoded')
 if(q.amount&&fare&&fare!==q.amount)return problem('Spoken fare differs from the QR total. Check the code.')
 if(q.amount||fare)return review({...q,amount:q.amount||fare,fixed:!!q.amount})
 enter(q.merchant)
}
$('scan').onclick=()=>{
 start()
 const ticket=show('LOCAL SCAN','Scan a test QR','Frame one code. Say the fare for an auto ride.')
 $('video').hidden=false;button('Cancel',close)
 let code,fare,listening=$('voice').checked
 const join=()=>{if(seq===ticket&&code&&!listening)picked(code,fare)}
 let hearing=false
 if(listening)stopMic=listen(lang(),text=>{
  if(seq!==ticket)return
  if(/cancel|रद्द/i.test(text))return close()
  fare=parseFare(text);listening=false;stamp('Speech ended');join()
 },()=>{listening=false;join()},()=>{hearing=true})
 stopCamera=scan($('video'),q=>{
  if(seq!==ticket)return
  if(!q)return picked(null)
  code=q
  if(q.amount&&!hearing){stopMic?.();listening=false}
  if(listening){
   $('hint').textContent=names[q.merchant]+' · Listening for a fare…'
   button('Continue without voice',()=>{stopMic?.();listening=false;join()})
  }
  join()
 },msg=>{if(seq===ticket)problem(msg+' Use Upload QR or try a sample merchant.')})
}
$('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 e.target.value='';start()
 const turn=show('QR IMPORT','Reading code…','Processed on this device.')
 const q=await readFile(file)
 if(seq===turn)picked(q)
}
$('ask').onclick=()=>{
 const turn=show('ON DEVICE','Ask Buddy','Ask about your balance or recorded payments. Never enter private codes.')
 $('question').hidden=false
 const query=$('query');query.value=''
 async function reply(text){
  if(seq!==turn)return
  stopMic?.();stopAudio?.();query.value=''
  const reply=localAsk(journal.wallet,text,data)
  if(reply.context!==data.context){
   lock(true)
   try{await save({context:reply.context})}catch{return}finally{lock(false)}
  }
  const result=reply.intent==='balance'?answer(text,data,lang()==='hi-IN'):reply.answer
  $('info').textContent=result
  if($('voice').checked)stopAudio=speak(result,lang(),()=>{})
 }
 $('askMic').onclick=()=>{
  stopAudio?.();stopMic?.();$('info').textContent='Listening…'
  stopMic=listen(lang(),reply,msg=>{if(seq===turn)$('info').textContent=msg})
 }
 query.onkeydown=e=>{if(e.key==='Enter')reply(query.value)}
 button('Ask Buddy',()=>reply(query.value))
}
$('auto').onclick=()=>{start();enter('auto-01')}
$('cafe').onclick=()=>{start();picked({merchant:'cafe',amount:8500})}
$('add').onclick=()=>{start();enter('fund')}
for(const [key,src] of [['code1','auto'],['code2','coffee']])$(key).onclick=()=>{
 show('TEST QR',src==='auto'?'Ramesh Auto':'Station Café · ₹85','Scan from another screen.')
 $('qr').src='/'+src+'.svg';$('qr').hidden=false
}
installShopping({show,button,alt,api,transfer,start,online,current:()=>seq,lang,money,voice:()=>$('voice').checked,stop:fn=>stopShopping=fn,stamp})
$('offline').checked=localStorage.getItem('demoOffline')==='1'
for(const k of ['voice','lang']){
 const prop=k==='lang'?'value':'checked'
 if(localStorage[k])$(k)[prop]=JSON.parse(localStorage[k])
 $(k).onchange=()=>localStorage[k]=JSON.stringify($(k)[prop])
}
try{
 lock(true);journal=await openJournal();data=await journal.read()
 lock(false);await sync()
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
}catch{block()}
