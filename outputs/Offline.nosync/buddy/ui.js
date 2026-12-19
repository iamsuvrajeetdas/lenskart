'use strict'
const $=id=>document.getElementById(id),money=n=>'₹'+(n/100).toLocaleString('en-IN',{minimumFractionDigits:n%100?2:0})
const dialog=$('dialog'),accept=$('accept'),session=Date.now().toString(36)
let db,state,view,serial=0,log=[],busy=false,blocked=true,mode='',rev=0,timer,armedAt=0,qrSeq=0
const say=(msg,warn=false)=>{$('message').textContent=msg;$('message').classList.toggle('warn',warn)}
const feedback={linked:'Demo bank linked. Add funds to your wallet.',funded:'Credits added from your demo bank.',wallet_low:'Insufficient wallet credits. No automatic bank transfer.',bank_low:'The demo bank has insufficient funds.',offline_only:'Offline. No transfer sent.',daily_limit:'This would exceed the ₹300 daily cap.',invalid:'Use a positive amount with up to two decimal places.',unknown:'Unverified QR. No payment allowed.',mismatch:'The amount differs from the fixed QR price.',draft:'Offline. Draft saved. Review again after reconnecting.',unlinked:'Link your demo bank first.',cancelled:'Review cancelled. Nothing sent.',expired:'Review expired. Review again.',private:'Unknown or private input. Try “balance” or “order milk from blinkit”.',unsupported:'Store or item unavailable. Nothing ordered.',offline:'Offline mode. You can check the ledger and prepare drafts.',online:'Demo service online. Recheck pending payments before spending.',denied:'Action blocked.',declined:'Demo transfer declined. Hold released.',pending:'Pending. Do not pay again.',no_review:'Start a new review.',unarmed:'Finish reviewing first.',stale:'This review has changed.',nothing_pending:'No open payments.'}
function stop(){
 clearInterval(timer);mode='';armedAt=0;accept.disabled=true
 if(dialog.open)dialog.close()
 if('speechSynthesis' in window)speechSynthesis.cancel()
}
function fail(){
 blocked=true;stop();say('Wallet unavailable. Storage failed or another tab changed the ledger. Reload and check activity before retrying.',true)
}
function startDB(){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('buddy-demo-v1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('journal')
  req.onsuccess=()=>{db=req.result;resolve()}
  req.onerror=reject
 })
}
// Compare-and-swap in a single IndexedDB transaction. No acknowledgement until commit.
function send(op,data={},actor='owner'){
 if(busy||blocked)return Promise.resolve(null)
 busy=true
 const start=performance.now()
 return new Promise(resolve=>{
  let r,next,tx
  const abort=()=>{busy=false;fail();resolve(null)}
  try{
   tx=db.transaction('journal','readwrite')
   const store=tx.objectStore('journal'),read=store.get('current')
   read.onsuccess=()=>{
    try{
     const old=read.result
     if(old&&op!=='restart'&&serial!==old.serial)throw Error()
     if(!old&&serial)throw Error()
     const input=old?old.state:Buddy.init()
     const event={...data,op,actor}
     r=Buddy.run(input,event,Date.now())
     if(!Buddy.checkBudget(r.trace,performance.now()-start))throw Error()
     next={state:r.state,serial:(old?.serial||0)+1,log:[...(old?.log||[]),{session,step:(old?.serial||0)+1,time:Date.now(),input:Buddy.safeOp(op),tools:r.trace,latencyMs:performance.now()-start,costPaise:0,verifier:r.view.code}].slice(-100)}
     store.put(next,'current')
    }catch{tx.abort()}
   }
   tx.onabort=abort
   tx.oncomplete=()=>{
    busy=false;state=next.state;view=r.view;serial=next.serial;log=next.log
    render()
    const code=view.code
    if(code==='restored')say(view.hold?feedback.pending:state.draft?'Saved draft · '+Buddy.merchants[state.draft.target]+' '+money(state.draft.amount)+'. Start a new review to pay.':state.linked?'Your local wallet is ready.':'Start by linking a fictional bank with ₹1,000.')
    else if(code==='balance')say((view.hold?'Last confirmed ':'Balance ')+money(view.balance)+(view.hold?' · '+feedback.pending:''))
    else if(['ordered','paid'].includes(code))say((code==='ordered'?'Demo order placed':'Demo payment complete')+' · '+money(state.receipts.at(-1).amount)+' · B-'+state.receipts.at(-1).revision)
    else if(feedback[code])say(feedback[code],!['linked','funded','online','cancelled'].includes(code))
    resolve(r)
   }
  }catch{abort()}
 })
}
function item(parent,title,desc){
 const div=document.createElement('div'),h=document.createElement('h3'),p=document.createElement('p')
 div.className='sep';h.textContent=title;p.className='small';p.textContent=desc;div.append(h,p);parent.append(div);return div
}
function render(){
 $('connection').textContent=view.online?'● Online demo':'○ Offline demo'
 $('bal').textContent=money(view.balance)
 $('balLabel').textContent=view.hold||!view.online?'Last confirmed balance':'Wallet balance'
 $('remaining').textContent=money(Buddy.limits.daily-view.spent)+' of ₹300 left'
 $('add').textContent=state.linked?'＋ Add funds':'Link demo bank'
 $('add').disabled=!!view.hold||!view.online
 $('pending').hidden=!view.hold
 $('sync').disabled=!view.online
 if(view.hold){
  $('hold').textContent='B-'+state.pending.revision+' · '+money(view.hold)+' pending. Estimated remaining '+money(view.estimate)+'. No new transfers until resolved.'
  $('remaining').textContent='On hold'
 }
 $('list').replaceChildren()
 item($('list'),'Demo bank',state.linked?money(view.bank)+' remaining':'Unlinked')
 const rows=[...state.loads,...state.receipts].sort((a,b)=>b.at-a.at)
 for(const x of rows){
  if(x.target)item($('list'),Buddy.merchants[x.target]+' · −'+money(x.amount),'B-'+x.revision+' · Merchant credited '+money(x.amount)+(x.sku?' · Order O-'+x.revision+' · '+x.qty+' × '+x.sku:''))
  else item($('list'),'Wallet funded · +'+money(x.amount),new Date(x.at).toLocaleString())
 }
 $('trace').textContent=log.slice(-10).reverse().map(x=>'#'+x.step+' '+x.input+' → '+x.verifier+' · '+x.latencyMs.toFixed(1)+' ms · ₹0\n'+x.tools.map(y=>y.tool).join(' › ')).join('\n\n')
}
function click(id,fn){$(id).addEventListener('click',ev=>{if(ev.isTrusted&&!blocked&&!busy)fn(ev)})}
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>{
 for(const t of document.querySelectorAll('[data-tab]')){
  const on=b===t;t.setAttribute('aria-selected',on);$(t.dataset.tab).hidden=!on
 }
}
function openDialog(next,title,sub,total,button){
 mode=next;accept.disabled=false
 $('title').textContent=title;$('sub').textContent=sub;$('total').textContent=total
 $('hint').textContent='Only fictional credits move.';accept.textContent=button
 $('funding').hidden=mode!=='fund';$('change').hidden=true
 dialog.showModal()
}
click('add',()=>state.linked?openDialog('fund','Add demo credits','Demo bank available',money(state.bank),'Add to wallet'):openDialog('link','Link a test account','No banking details needed. Your wallet starts empty.','₹1,000','Link demo bank'))
click('connection',()=>send(view.online?'offline':'online'))
click('sync',()=>send('sync'))
function cancel(){stop();send('cancel')}
dialog.oncancel=ev=>{ev.preventDefault();cancel()}
click('cancel',cancel)
click('change',()=>{
 $('amount').value=(state.proposal.amount/100).toString()
 cancel();$('amount').focus();$('amount').select()
})
async function review(result){
 if(!result||!['review','phone_review'].includes(result.view.code))return
 if(document.hidden){cancel();return}
 const p=state.proposal,amount=money(p.amount),name=Buddy.merchants[p.target],id=p.revision
 rev=id
 const sku=Buddy.catalog.find(x=>x.sku===p.sku)
 const desc=sku?p.qty+' × '+sku.title+' · '+money(sku.fee)+' delivery included · Demo home': 'Demo transfer · Verify the recipient and amount'
 openDialog('pay',name,desc,amount,'I reviewed the details')
 $('change').hidden=p.fixed
 $('hint').textContent=(p.amount>Buddy.limits.quick?'Expanded phone review. ':'')+'Wallet after payment '+money(view.balance-p.amount)+'.'
 if($('audio').checked){
  const voice=window.speechSynthesis?.getVoices().find(v=>v.localService&&v.lang.startsWith('en'))
  if(!voice){$('hint').textContent+=' No local voice. Review the text.';return}
  const u=new SpeechSynthesisUtterance('Demo payment. '+name+'. '+(p.amount/100)+' rupees.')
  u.voice=voice;mode='speaking';accept.disabled=true;accept.textContent='Listen to the review…'
  u.onend=()=>{if(mode==='speaking'&&rev===id)arm(id)}
  u.onerror=()=>{if(mode==='speaking'&&rev===id)cancel()}
  speechSynthesis.speak(u)
 }
}
async function arm(id){
 mode='arming';accept.disabled=true
 const r=await send('finished',{revision:id})
 if(!r||r.view.code!=='armed'||mode!=='arming'||document.hidden){stop();return}
 mode='ready';armedAt=performance.now()
 const tick=()=>{
  if(mode!=='ready')return
  const left=Buddy.limits.ttl-Math.max(performance.now()-armedAt,Date.now()-state.proposal.ready)
  if(left<=0){stop();send('cancel').then(()=>say(feedback.expired,true));return}
  accept.disabled=performance.now()-armedAt<450
  accept.textContent=(state.proposal.sku?'Place demo order':'Confirm demo payment')+' · '+Math.ceil(left/1000)+'s'
 }
 tick();timer=setInterval(tick,100)
}
let pressStart=0
accept.addEventListener('pointerdown',()=>{pressStart=performance.now()})
accept.addEventListener('keydown',e=>{if(!e.repeat)pressStart=performance.now()})
click('accept',ev=>{
 if(mode==='pay')return arm(rev)
 if(mode==='fund'||mode==='link'){
  const op=mode;stop();return send(op,{amount:$('top').value.trim()})
 }
 if(mode!=='ready'||(ev.detail&&pressStart<armedAt+450)||performance.now()-armedAt>=Buddy.limits.ttl)return
 const op=state.proposal.amount>Buddy.limits.quick?'phone':'confirm', fault=$('fault').value
 $('fault').value='';stop();send(op,{revision:rev,fault})
})
click('review',async()=>review(await send('pay',{qr:$('recipient').value,amount:$('amount').value.trim()})))
click('ask',async()=>{
 const e=command($('cmd').value);$('cmd').value=''
 await review(await send(e.op,e,'model'))
})
for(const x of Buddy.catalog){
 const row=item($('catalog'),Buddy.merchants[x.store]+' · '+x.title,money(x.price)+' each + '+money(x.fee)+' delivery')
 const line=document.createElement('div'),qty=document.createElement('input'),buy=document.createElement('button')
 line.className='row';line.style.marginTop='10px';qty.type='number';qty.min=1;qty.value=1;qty.setAttribute('aria-label','Quantity '+x.sku)
 buy.textContent='Review order';buy.className='full'
 buy.onclick=async ev=>{if(ev.isTrusted)review(await send('buy',{store:x.store,sku:x.sku,qty:Number(qty.value)}))}
 line.append(qty,buy);row.append(line)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)cancel()})
window.addEventListener('offline',()=>{stop();send('offline')})
navigator.mediaDevices?.addEventListener('devicechange',()=>{if(dialog.open)cancel()})
$('recipient').onchange=()=>{qrSeq++;$('amount').value=''}
for(const key of ['photo','camera'])$(key).onchange=async ev=>{
 const seq=++qrSeq,f=ev.target.files[0];ev.target.value=''
 const select=$('recipient');select.selectedIndex=-1;$('amount').value='';$('review').disabled=true
 try{
  if(!f||f.size>12000000||!/^image\/(png|jpeg|webp)$/.test(f.type))throw Error()
  const bitmap=await createImageBitmap(f)
  const canvas=document.createElement('canvas'),scale=Math.min(1,1200/Math.max(bitmap.width,bitmap.height))
  const w=canvas.width=Math.round(bitmap.width*scale),h=canvas.height=Math.round(bitmap.height*scale)
  const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,w,h);bitmap.close()
  const read=()=>jsQR(ctx.getImageData(0,0,w,h).data,w,h)
  const hit=read()
  if(!hit||!/^buddy-demo:\/\/merchant\/(auto-01|cafe)(\?paise=\d{1,6})?$/.test(hit.data))throw Error()
  const loc=hit.location
  ctx.fillStyle='white';ctx.beginPath()
  for(const pt of [loc.topLeftCorner,loc.topRightCorner,loc.bottomRightCorner,loc.bottomLeftCorner])ctx.lineTo(pt.x,pt.y)
  ctx.closePath();ctx.fill()
  if(read())throw Error()
  if(seq!==qrSeq)return
  const target=hit.data.split('/').pop().split('?')[0],fixed=hit.data.split('paise=')[1]
  if(select.options.length>3)select.remove(3)
  select.add(new Option('Imported · '+Buddy.merchants[target]+(fixed?' · '+money(+fixed):''),hit.data))
  select.selectedIndex=3
  say('Demo QR decoded. Check that this is the current recipient before reviewing.')
 }catch{if(seq===qrSeq)say('Use one clear, enrolled demo QR. No recipient selected.',true)}
 finally{$('review').disabled=false}
}
click('download',()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(log,null,2)],{type:'application/json'}));a.download='buddy-trace.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
})
startDB().then(()=>{blocked=false;return send('restart')}).catch(fail)
