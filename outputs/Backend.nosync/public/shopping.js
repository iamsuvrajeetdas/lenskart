import {eligible,quote,deliveryWords,allowedDomain} from './delivery.js'
import {listings} from './compare.js'
import {classifyFrame,matchCarton} from './capture.js'
import {labels,instruction,compare,googleURL,safeName,rankLeads,knownProduct,containsProduct} from './compare.js'
import {listen,speak} from './senses.js'

export function installShopping({show,button,alt,api,transfer,start,online,current,lang,money,voice,stop,stamp}){
 const $=id=>document.getElementById(id)
 const need=$('need'),name=$('product'),command=$('instruction'),info=$('info'),hint=$('hint')
 let turn,photo,abort,stopMic,stopAudio
 const active=()=>current()===turn&&!document.hidden
 const field=()=>name.value.trim()
 const key=()=>knownProduct(field())
 function reset(){
  if(!$('shopping').hidden){name.value='';command.value=''}
  abort?.abort();stopMic?.();stopAudio?.();photo=null
  $('uploadConsent').hidden=true
  $('productFile').value=''
  $('shopping').hidden=true
 }
 stop(reset)
 function editor(){
  turn=show('PHONE · SHOPPING','Find a product','Choose the sample or enter a product with its model and size. Speak or type the search instruction.')
  $('shopping').hidden=false
  button('Compare demo offers',local)
  function updateWindow(){
   invalidate()
   $('deliveryHint').textContent=need.value==='asap'?'10-minute limit · Check quick delivery first. Demo times are simulated.':need.value==='day'?'24-hour limit · Include Amazon and BigBasket in searches. Demo times are simulated.':'Choose a deadline. No automatic extension.'
   hint.textContent=need.value?'Choose a product and give your instruction.':'When do you need it? Say ASAP or within a day.'
  }
  need.onchange=updateWindow
  updateWindow()
  if(!need.value&&voice())stopAudio=speak('When do you need it? As soon as possible, or within a day?',lang(),()=>{})
  $('whenMic').onclick=()=>{
   invalidate();hint.textContent='Say ASAP or within a day.'
   const id=turn
   stopMic=listen(lang(),text=>{
    if(id!==current())return
    need.value=deliveryWords(text)||'';updateWindow()
   },()=>{if(id===current())hint.textContent='Choose the delivery window from the list.'})
  }
  $('product').oninput=()=>{photo=null;$('uploadConsent').hidden=true;invalidate()}
  command.oninput=invalidate
  $('sample').onclick=()=>{name.value=labels.amul;name.dispatchEvent(new Event('input'))}
  $('similar').onclick=()=>{command.value='Find something similar';invalidate()}
  $('exact').onclick=()=>{command.value='Find this exact product at the lowest price';invalidate()}
  $('shopMic').onclick=()=>{
   invalidate();hint.textContent='Listening on this device…'
   const id=turn
   stopMic=listen(lang(),text=>{if(id!==current())return;command.value=text;local()},()=>{if(id===current())hint.textContent='Local speech unavailable. Type your instruction.'})
  }
 }
 function invalidate(){
  abort?.abort();stopMic?.();stopAudio?.();info.replaceChildren()
  hint.textContent='Compare saved prices on this device or choose an online search.'
 }
 function plan(){
  if(!need.value){hint.textContent='When do you need it? Choose a delivery time first.';need.focus();return}
  const p=instruction(command.value)
  if(!p||!safeName(field())){
   hint.textContent='Check the product name. Try “lowest price” or “similar under ₹80”. Put the model and size in the product field.'
   return
  }
  return {...p,window:need.value}
 }
 function link(title,url){
  const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=title
  info.append(a,document.createTextNode('\n'))
 }
 function local(){
  invalidate()
  const p=plan();if(!p)return
  const product=key()
  if(!product){hint.textContent='No saved listing for this product. Try Google Shopping or the optional Gemini search.';return}
  const t=performance.now()
  const rows=compare(product,p,listings.filter(row=>eligible(row,p.window)))
  const best=rows[0]
  stamp('Phone comparison '+(performance.now()-t).toFixed(2)+' ms')
  if(!best){hint.textContent='No matching demo offer within this time and budget. Change the deadline or cancel.';return}
  const exact=p.match==='exact'
  const summary=(exact?'Same product':'Alternative')+' · '+best.name+' · '+money(best.amount)+' on '+best.store
  const selected=quote(best,p.window)
  hint.textContent=summary+' · '+selected.etaMinutes+' min simulated'
  info.textContent='Demo sellers only · Simulated delivery · ₹0 fee\n'
  for(const r of rows)info.append(r.store+' · '+money(r.price)+' · '+quote(r,p.window).etaMinutes+' min demo\n')
  if(online()){
   const b=document.createElement('button');b.className='secondary';b.id='shopReview';b.textContent='Review with demo credits'
   b.onclick=()=>{if(active())review(product,p,best)}
   info.append(b)
  }else info.append('Offline · Review again when connected.')
  if(voice())stopAudio=speak('Demo offer. '+summary+'. Simulated arrival in '+selected.etaMinutes+' minutes.',lang(),()=>{})
 }
 async function review(product,p,best){
  const savedCommand=command.value
  const id=show('TEST CREDITS','Checking offer…','Verifying the selected item and wallet limits.')
  button('Please wait')
  try{
   const {review:r}=await api('propose',{product,plan:p,window:p.window,sku:best.sku})
   if(id!==current()||document.hidden)return
   if(!r.quote||Object.entries(quote(best,p.window)).some(([k,v])=>r.quote[k]!==v)||r.sku!==best.sku||r.amount!==best.amount||r.product.name!==best.name||r.product.store!==best.store)throw Error()
   const ticket=show('DEMO SHOP · '+(p.match==='exact'?'EXACT':'ALTERNATIVE'),r.product.name,r.product.store+' demo seller · '+r.quote.etaMinutes+' min simulated · '+money(r.amount)+' including ₹0 simulated delivery. No order will be placed.')
   const payment={id:r.id,merchant:'shop',amount:r.amount,sku:r.sku,quote:r.quote,approved:true}
   const until=Math.min(r.expires,Date.now()+15000)
   function arm(){
    if(current()!==ticket||document.hidden)return
    button('Approve '+money(r.amount)+' in demo credits',()=>{
     if(current()!==ticket||document.hidden)return
     if(Date.now()>=until||!online())return show('EXPIRED','Review again','No payment sent.')
     transfer(payment,r.token,r.phoneRequired)
    })
   }
   button('Read back…');alt('Change search',()=>{editor();name.value=labels[product];command.value=savedCommand})
   if(voice())stopAudio=speak(r.product.name+' from '+r.product.store+', '+r.amount/100+' demo rupees, simulated arrival in '+r.quote.etaMinutes+' minutes. Approve?',lang(),arm)
   else arm()
  }catch{if(id===current())show('REVIEW REQUIRED','Could not verify offer','Check your balance, limits and connection. No payment sent.')}
 }
 async function cloud(body){
  if(!online())throw Error('Offline. Use saved offers.')
  abort?.abort()
  const controller=abort=new AbortController()
  const res=await fetch('/api/market',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)]),body:JSON.stringify({...body,consent:true})})
  const out=await res.json()
  if(controller.signal.aborted||!active())throw new DOMException('Cancelled','AbortError')
  if(!res.ok)throw Error(res.status===503?'Gemini is not configured. Try Google Shopping or saved prices.':res.status===429?'Please wait a moment and retry.':'No verified result. Check the product details.')
  return out
 }
 function fail(e){if(active()&&e.name!=='AbortError')hint.textContent=e.message}
 let frame=0
 $('productFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  const id=turn,n=++frame
  invalidate();name.value='';photo=null;$('uploadConsent').hidden=true
  e.target.value=''
  if(file.size>8000000)return void(hint.textContent='Choose a smaller photo (under 8 MB).')
  hint.textContent='Checking photo on this device…'
  try{
   // Permission here covers local encoding only. A second, explicit action sends a crop.
   const r=await classifyFrame(file,{active:true,intent:'shop',consent:true,online:true})
   if(!active()||id!==turn||n!==frame||field())return
   if(r.action!=='search_product'){hint.textContent='QR detected. Use Scan & pay separately. No upload.';return}
   const found=await matchCarton(r.data)
   if(!active()||id!==turn||n!==frame||field())return
   stamp('Photo processed on phone')
   if(found){name.value=labels[found];hint.textContent='Saved image matched. Check the name and pack size.'}
   else{photo=r.data;$('uploadConsent').hidden=false;hint.textContent='No local match. Type the product or send this product-only photo to Gemini.'}
  }catch{if(active()&&id===turn)hint.textContent='Could not read image. Enter a product name.'}
 }
 $('uploadConsent').onclick=async()=>{
  if(!photo||!active())return
  invalidate();hint.textContent='Reading label with Gemini…'
  try{
   const result=await cloud({task:'label',data:photo})
   name.value=result.label;photo=null;$('uploadConsent').hidden=true
   hint.textContent='Verify the model and size before searching.'
  }catch(e){fail(e)}
 }
 $('google').onclick=()=>{
  invalidate();const p=plan();if(!p)return
  if(!online()){hint.textContent='Offline. Use saved offers.';return}
  hint.textContent='Research only. Google results cannot authorize an order.'
  link('Search Google Shopping for '+field(),googleURL(field(),p))
 }
 $('gemini').onclick=async()=>{
  invalidate();const p=plan();if(!p)return
  hint.textContent='Checking public listings with Gemini…'
  try{
   const out=await cloud({task:'compare',label:field(),match:p.match,window:p.window})
   const rows=rankLeads(out.leads,p).filter(r=>allowedDomain(r.store,p.window)).filter(r=>p.match==='exact'?containsProduct(field(),r.name):!containsProduct(field(),r.name))
   hint.textContent=rows.length?'Research only · Seller identity and arrival are unverified. No checkout.':'No cited prices matched. Try Google Shopping.'
   for(const r of rows)link(r.name+' · '+r.store+' · '+money(r.price),r.url)
  }catch(e){fail(e)}
 }
 $('shop').onclick=()=>{start();need.value='';name.value='';command.value='Find this product at the lowest price';editor()}
}
