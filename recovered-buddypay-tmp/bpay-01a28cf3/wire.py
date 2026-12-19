from pathlib import Path
p=Path('server.mjs')
s=p.read_text()
def change(a,b):
 global s
 assert a in s,a
 s=s.replace(a,b)
change("import { DatabaseSync }", """import {makeMemory} from './memory.mjs'
import {makeShop,products} from './shop.mjs'
import {Issue,guard} from './vision.mjs'
import { DatabaseSync }""")
change('clock = Date.now)', 'clock = Date.now,provider)')
change('PRAGMA busy_timeout=3000;', 'PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;')
change('  function request(op, input) {', '''  const memory=makeMemory(db,clock)
  const shop=makeShop(db,clock,provider)
  function request(op, input) {''')
change('    const {wallet:w,id,merchant:m,amount:a,token,phone}', '''    const {wallet:w,id,merchant:m,amount:a,token,phone,sku}''')
change("        if(op==='state') return {ok:true}", """        if(op==='state'||op==='ask') return {ok:true}
        if(op==='forget'){memory.forget(w);shop.forget(w);return {ok:true}}
        if(op==='recall')return shop.recall(input)
        if(op==='checkout'){
          const cart=shop.cart(input)
          const product=products.find(x=>x.sku===cart.sku)
          if(cart.amount>account().balance||cart.amount+spent>30000)throw new Issue('funds_or_daily_limit',409)
          const previous=get('SELECT * FROM events WHERE wallet=? AND id=?',w,cart.id)
          if(previous&&!previous.token)throw new Issue('review_superseded',409)
          if(!previous){
            run('UPDATE events SET token=NULL WHERE wallet=? AND at IS NULL',w)
            run('INSERT INTO events(wallet,id,merchant,amount,token,expires) VALUES(?,?,?,?,?,?)',w,cart.id,'shop',cart.amount,randomUUID(),now+15000)
          }
          const approval=get('SELECT token,expires FROM events WHERE wallet=? AND id=?',w,cart.id)
          return {ok:true,review:{...cart,...approval,product,phoneRequired:cart.amount>20000}}
        }""")
change("        if(!['auto-01','cafe'].includes(m)) return fail('Unrecognised merchant')","""        if(m==='shop'){
          if(op!=='confirm'||input.approved!==true)return fail('Explicit shopping approval required')
          if(old?.at==null&&!shop.matches(input))return fail('Item, availability or price changed. Review again.')
          if(old?.at!=null&&get('SELECT sku FROM carts WHERE wallet=? AND id=?',w,id)?.sku!==sku)return fail('Item changed')
        }else if(!['auto-01','cafe'].includes(m)) return fail('Unrecognised merchant')""")
change("      const receipts = db.prepare('SELECT id,merchant,amount,at FROM events WHERE wallet=? AND at IS NOT NULL AND merchant IS NOT NULL ORDER BY at DESC,rowid DESC').all(w)", """      const receipts = db.prepare('SELECT e.id,e.merchant,e.amount,e.at,c.sku FROM events e LEFT JOIN carts c ON c.wallet=e.wallet AND c.id=e.id WHERE e.wallet=? AND e.at IS NOT NULL AND e.merchant IS NOT NULL ORDER BY e.at DESC,e.rowid DESC').all(w)""")
change("      db.exec('COMMIT')", """      if(op==='ask'){
        guard(typeof input.text==='string'&&input.text.length<=300,'bad_question')
        result.reply=memory.ask(w,input.text,result.state)
      }
      db.exec('COMMIT')""")
change('  return {request,close:()=>db.close()}',"""  async function dispatch(op,input){
    guard(uuid(input?.wallet),'invalid_wallet')
    if(op==='search')return shop.search(input)
    return request(op,input)
  }
  return {request,dispatch,close:()=>db.close()}""")
change("if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){", """export function startServer(provider){""")
change('  const ledger=makeLedger(process.env.DB_PATH || fileURLToPath(new URL(\'./demo.sqlite\',import.meta.url)))',"""  const ledger=makeLedger(process.env.DB_PATH || fileURLToPath(new URL('./demo.sqlite',import.meta.url)),Date.now,provider)""")
change('  createServer(async(req,res)=>{',"""  let requests=0,peak=0
  const server=createServer(async(req,res)=>{
    peak=Math.max(peak,process.memoryUsage.rss());requests++""")
change("      if(path.startsWith('/api/')){","""      if(path==='/bench/metrics'&&process.env.BPAY_BENCH==='1') return json(200,{requests,peakSampledRSS:peak,...process.memoryUsage()})
      if(path.startsWith('/api/')){""")
change("        let body=''","""        const limit=path==='/api/search'?1401000:8192
        req.setEncoding('utf8')
        let body=''""")
change('body.length>8192','body.length>limit')
change('        return json(200,ledger.request(path.slice(5),input))',"""        if(path==='/api/search'&&input?.mode==='gemini'&&!provider){
          if(!process.env.GEMINI_API_KEY||!process.env.BPAY_SEARCH_SECRET)return error(503,'Gemini not configured')
          if(req.headers['x-search-secret']!==process.env.BPAY_SEARCH_SECRET)return error(403,'Provider access denied')
        }
        return json(200,await ledger.dispatch(path.slice(5),input))""")
change("    }catch(e){error(e.code==='ENOENT'?404:500,'Request failed')}","""    }catch(e){
      if(e instanceof Issue)return error(e.status,e.code)
      error(e.code==='ENOENT'?404:500,'Request failed')
    }""")
s=s.rstrip()[:-1]+"""  server.on('close',ledger.close)
  return server
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url)startServer()
"""
p.write_text(s)
