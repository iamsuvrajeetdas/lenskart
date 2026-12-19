import {eligible} from './public/delivery.js'
// Interactive CLI uses the same SQLite ledger and dispatcher as the HTTP app.
import {makeLedger} from './server.mjs'
import {fixture} from './vision.mjs'
import {randomUUID} from 'node:crypto'
import {readFileSync,statSync} from 'node:fs'
import {createInterface} from 'node:readline/promises'
import {stdin,stdout} from 'node:process'
const live=process.argv[2]==='--send-product-to-gemini'
const lab=process.argv.includes('--approved-fixture-test')&&!live
const wallet=randomUUID()
const ledger=makeLedger(':memory:')
const api=(op,body={})=>ledger.dispatch(op,{wallet,...body})
const rl=createInterface({input:stdin,output:stdout})
try{
 const window=lab?'day':(await rl.question('Delivery window (asap or day)? ')).trim().toLowerCase()
 if(!['asap','day'].includes(window))throw Error('Choose asap or day before searching.')
 if(live){
  if(!process.env.GEMINI_API_KEY)throw Error('No GEMINI_API_KEY configured')
  if(statSync(process.argv[3]).size>1048576)throw Error('Supply a product-only JPG or PNG up to 1 MiB.')
  if((await rl.question('Send cleaned product photo to Gemini and a category query to Google Search? Type SEND: '))!=='SEND')throw Error('Cancelled before upload')
 }
 const img=live?readFileSync(process.argv[3]):await fixture('cable')
 console.log(live?'Gemini discovery · test inventory only':'Synthetic cable sample · no cloud request')
 const x=await api('search',{mode:live?'gemini':'fixture',consent:live,data:img.toString('base64'),budget:100000})
 console.log({category:x.category,trace:x.trace,usage:x.usage,queries:x.queries,sources:x.sources})
 console.table(x.offers.filter(o=>eligible(o,window)))
 const budget=lab?10000:100*Number(await rl.question('Find the cheapest test offer within how many rupees? '))
 const offers=(await api('recall',{ref:x.ref,budget})).offers.filter(o=>eligible(o,window))
 if(!offers.length)throw Error('No eligible items. No debit.')
 const {review:r}=await api('checkout',{window,ref:x.ref,budget,sku:offers.sort((a,b)=>a.amount-b.amount)[0].sku})
 console.log('Delivery',r.quote)
 console.log('Demo shop · '+r.product.name+' · ₹'+r.product.price/100+' + ₹'+r.product.delivery/100+' delivery = ₹'+r.amount/100)
 if(r.phoneRequired)throw Error('Phone approval required. No debit.')
 if(!lab&&(await rl.question('Type PAY within 15 seconds to spend demo credits: '))!=='PAY')throw Error('Cancelled. No debit.')
 const paid=await api('confirm',{...r,approved:true})
 if(!paid.ok)throw Error(paid.error)
 console.log('Test receipt',paid.state.receipts[0],'Remaining ₹'+paid.state.balance/100)
}catch(e){console.error(e.message);process.exitCode=1}
finally{rl.close();ledger.close()}
