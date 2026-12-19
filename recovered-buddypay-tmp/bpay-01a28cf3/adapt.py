from pathlib import Path
p=Path('memory.mjs')
s=p.read_text()
head=s[:s.index('export function makeMemory')]
core=s[s.index('  function ask'):]
core=core.replace("const total = list => list.reduce((sum,r)=>sum+r.amount,0)","""const total = list => list.reduce((sum,r)=>sum+r.amount,0)
    const totals=state.daily?.filter(r=>r.day===today-Number(past))
    const groups=totals??rows""").replace("total(rows.filter","total(groups.filter").replace("const matches = rows.filter","const matches = groups.filter")
Path('public/context.js').write_text(head+"""export function bindContext(read,write,forget,clock=Date.now){
"""+core+"""
export function localAsk(wallet,input,snapshot,now=Date.now()){
 let context=snapshot.context
 const memory=bindContext({get:(w,d)=>context?.day===d?{...context}:null},
  {run:(w,day,destination,budget,topic)=>{context={day,destination,budget,topic}}},
  ()=>{context=null},()=>now)
 const reply=memory.ask(wallet,input,{...snapshot.state,pending:snapshot.pending})
 return {...reply,context}
}
""")
p.write_text("import {bindContext} from './public/context.js'\n"+head[head.index('const uuid'):head.index('const secret')]+s[s.index('export function makeMemory'):s.index('  function ask')]+'  return bindContext(read,write,forget,clock)\n}\n')
p=Path('public/app.js')
s=p.read_text().replace("import {answer}","import {localAsk} from './context.js'\nimport {answer}").replace("const names={","const names={shop:'Demo shop',")
s=s.replace("function reply(text){","async function reply(text){").replace("const result=answer(text,data,lang()==='hi-IN')","""const reply=localAsk(journal.wallet,text,data)
  if(reply.context!==data.context){
   lock(true)
   try{await save({context:reply.context})}catch{return}finally{lock(false)}
  }
  const result=reply.intent==='balance'?answer(text,data,lang()==='hi-IN'):reply.answer""")
p.write_text(s)
p=Path('public/sw.js')
p.write_text(p.read_text().replace("'/assistant.js'","'/assistant.js','/context.js'").replace('b-pay-v2','b-pay-v3'))
p=Path('server.mjs')
s=p.read_text().replace("const spent = get", "const spent = get").replace("AND e.merchant IS NOT NULL ORDER BY e.at DESC,e.rowid DESC').all(w)","AND e.merchant IS NOT NULL ORDER BY e.at DESC,e.rowid DESC LIMIT 100').all(w)").replace("AND merchant IS NULL ORDER BY at DESC,rowid DESC').all(w)","AND merchant IS NULL ORDER BY at DESC,rowid DESC LIMIT 100').all(w)")
s=s.replace("      result.state = {...account(),spent:receipts.reduce((s,r)=>s+(r.at>=midnight?r.amount:0),0),receipts,loads}","""      if(op==='status'||op==='confirm'||op==='fund'){
        const entry=get('SELECT id,merchant,amount,at FROM events WHERE wallet=? AND id=? AND at IS NOT NULL',w,id)
        if(entry){
          const rows=entry.merchant?receipts:loads
          if(!rows.some(r=>r.id===id))rows.push(entry)
        }
      }
      const daily=db.prepare('SELECT CAST((at+19800000)/86400000 AS INT) day,merchant,SUM(amount) amount FROM events WHERE wallet=? AND at>=? AND merchant IS NOT NULL GROUP BY day,merchant').all(w,midnight-86400000)
      const today=Math.floor((now+19800000)/86400000)
      result.state={...account(),spent:daily.reduce((s,r)=>s+(r.day===today?r.amount:0),0),receipts,loads,daily}""")
s=s.replace("  async function dispatch(op,input){", """  async function dispatch(op,input){""")
p.write_text(s)
