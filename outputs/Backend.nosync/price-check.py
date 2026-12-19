"""Local component benchmark. Feed only current public shelf prices inspected
by the operator on merchant pages. No model calls or merchant transactions."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,json,os,hashlib,base64
photo=Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(photo).hexdigest()=='45a28b46e7ae231b90dac067d019e6057ca974a6a12db75626db24728f03498a'
observations=json.load(sys.stdin)
assert len(observations)>=2 and all(isinstance(x['price'],int) and x['price']>0 for x in observations)
with sync_playwright() as pw:
 shells=list(Path.home().glob('Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell'))
 b=pw.chromium.launch(executable_path=str(shells[-1]) if shells else None,args=['--enable-precise-memory-info'])
 p=b.new_page(viewport={'width':390,'height':844})
 base='http://127.0.0.1:4194'
 p.goto(base)
 p.wait_for_function("document.querySelector('#balance').innerText.includes('500')")
 report=p.evaluate("""async ({photo,offers})=>{
  const {classifyFrame,matchCarton}=await import('/capture.js')
  const {rankLeads,instruction}=await import('/compare.js')
  const {checkOffer}=await import('/delivery.js')
  const stages=[]
  async function sample(name,f){
   const startHeap=performance.memory.usedJSHeapSize,t=performance.now()
   const value=await f()
   stages.push({name,ms:performance.now()-t,startHeap,endHeap:performance.memory.usedJSHeapSize})
   return value
  }
  const blob=new Blob([Uint8Array.from(atob(photo),x=>x.charCodeAt(0))],{type:'image/png'})
  const plan=await sample('interpret instruction',()=>instruction('find the exact product at the lowest price'))
  const frame=await sample('decode QR check and JPEG',()=>classifyFrame(blob,{active:true,intent:'shop',consent:true,online:true}))
  if(frame.action!=='search_product')throw Error('route failed')
  const recognized=await sample('reference recognition',()=>matchCarton(frame.data))
  if(recognized!=='amul')throw Error('unrecognized')
  const leads=await sample('sort observed shelf prices',()=>rankLeads(offers.map(x=>({...x,match:'exact'})),plan))
  const registry=new Map()
  const stops=await sample('eligibility checks',()=>['asap','day'].map(window=>({window,results:leads.map(x=>checkOffer(x,window,registry,Date.now(),null))})))
  const balance=document.querySelector('#balance').innerText
  return {recognized,stages,leads,stops,balance}
 }""",{'photo':base64.b64encode(photo).decode(),'offers':observations})
 assert all(all(s['results']) for s in report['stops'])
 report['scope']='Separate Mac Chromium component run. Manually transferred live browser observations, no seller registry or location supplied. No simulated price fallback.'
 print(json.dumps(report,indent=2,ensure_ascii=False))
 b.close()
