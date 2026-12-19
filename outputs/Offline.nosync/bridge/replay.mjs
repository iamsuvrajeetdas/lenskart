import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {Bridge} from './bridge.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const amount=process.argv[2]||'110'
const b=new Bridge(),trace=[],run=randomUUID()
let now=Date.now()
function send(kind,data={}){
 const event={kind,source:'fixture',session:b.session,...data}
 const out=b.input(event,now+=200)
 trace.push({input:kind,tools:b.tools,result:out})
 console.log(kind.padEnd(10),out)
 return out
}
console.log('SIMULATION • Fictional wallet • No hardware or real funds')
send('down',{seq:1,at:now+200})
send('up',{seq:2,at:now+200})
send('qr',{codes:['buddy-demo://merchant/auto-01']})
if(send('fare',{amount})==='read_back'){
 console.log('Read aloud: Ramesh Auto, ₹'+(b.wallet.proposal.amount/100)+'. Click again to confirm.')
 send('done',{version:b.version})
 send('down',{seq:3,at:now+200})
 console.log('Demo balance ₹'+b.wallet.balance/100+' · Receipts '+b.wallet.receipts.length)
}
fs.mkdirSync('runs',{recursive:true})
fs.writeFileSync('runs/replay-'+run+'.json',JSON.stringify({run,trace},null,2))
