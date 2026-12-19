import {market} from './market.mjs'
import {makeMemory} from './memory.mjs'
import {makeShop,products} from './shop.mjs'
import {Issue,guard} from './vision.mjs'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { extname, resolve, sep } from 'node:path'

// Simulation only. The wallet UUID identifies a test session, not a bank customer.
const uuid = x => typeof x === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(x)
const root = fileURLToPath(new URL('./public/', import.meta.url))
const types = {'.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.webmanifest':'application/manifest+json','.ico':'image/x-icon','.wasm':'application/wasm','.woff2':'font/woff2'}
export function makeLedger(path = ':memory:', clock = Date.now,provider) {
  const db = new DatabaseSync(path)
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS sessions(wallet TEXT PRIMARY KEY, balance INTEGER NOT NULL CHECK(balance >= 0), bank INTEGER NOT NULL CHECK(bank >= 0), version INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS events(wallet TEXT, id TEXT, merchant TEXT, amount INTEGER, at INTEGER, token TEXT, expires INTEGER, PRIMARY KEY(wallet,id));
    CREATE INDEX IF NOT EXISTS history ON events(wallet,at);`)
  const run = (sql,...args) => db.prepare(sql).run(...args)
  const get = (sql,...args) => db.prepare(sql).get(...args)
  const memory=makeMemory(db,clock)
  const shop=makeShop(db,clock,provider)
  function request(op, input) {
    const {wallet:w,id,merchant:m,amount:a,token,phone,sku} = input ?? {}
    if (!uuid(w)) return {ok:false,error:'Invalid test wallet',status:'declined',state:null}
    db.exec('BEGIN IMMEDIATE')
    try {
      const now = clock()
      const midnight = Math.floor((now+19800000)/86400000)*86400000-19800000
      run('INSERT OR IGNORE INTO sessions VALUES(?,50000,50000,0)',w)
      const account = () => get('SELECT balance,bank,version FROM sessions WHERE wallet=?',w)
      const spent = get('SELECT COALESCE(SUM(amount),0) AS total FROM events WHERE wallet=? AND merchant IS NOT NULL AND at>=?',w,midnight).total
      function processRequest(){
        const fail = error => ({ok:false,error,status:'declined'})
        const paid = {ok:true,status:'paid'}
        if(op==='state'||op==='ask') return {ok:true}
        if(op==='forget'){memory.forget(w);shop.forget(w);return {ok:true}}
        if(op==='recall')return shop.recall(input)
        if(op==='checkout'||op==='propose'){
          const cart=shop.cart(op==='propose'?{wallet:w,...shop.propose(input)}:input)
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
        }
        if(!uuid(id)) return fail('Invalid operation ID')
        const old = get('SELECT * FROM events WHERE wallet=? AND id=?',w,id)
        if(op==='status') {
          if(old?.at!=null) return paid
          if(old && (!old.token || old.expires<=now)) return {ok:true,status:'declined'}
          return {ok:true,status:'unknown'}
        }
        if(!['prepare','confirm','fund'].includes(op)) return fail('Unknown action')
        if(!Number.isSafeInteger(a)||a<1||a>100000) return fail('Enter a valid positive amount in paise')
        const {balance,bank} = account()
        if(op==='fund') {
          if(old) return old.merchant===null && old.amount===a ? paid : fail('Operation ID already used')
          if(a>bank) return fail('Insufficient test bank funds')
          run('UPDATE sessions SET bank=bank-?,balance=balance+?,version=version+1 WHERE wallet=?',a,a,w)
          run('INSERT INTO events(wallet,id,amount,at) VALUES(?,?,?,?)',w,id,a,now)
          return paid
        }
        if(m==='shop'){
          if(op!=='confirm'||input.approved!==true)return fail('Explicit shopping approval required')
          if(!shop.matches(input,old?.at!=null))return fail('Item, seller, delivery or total changed. Review again.')
        }else if(!['auto-01','cafe'].includes(m)) return fail('Unrecognised merchant')
        if(old && (old.merchant!==m||old.amount!==a)) return fail('Payment details changed. Start again.')
        if(op==='confirm'){
          if(!old || !old.token || old.token!==token) return fail('Approval does not match this payment')
          if(old.at!=null) return paid
          if(old.expires<=now) return fail('Approval expired. Start again.')
          if(a>20000 && phone!==true) return fail('Review on phone required above ₹200')
        } else if(old) {
          if(old.at!=null) return paid
          if(!old.token || old.expires<=now) return fail('Approval expired. Start again.')
          return {ok:true,token:old.token}
        }
        if(a>balance) return fail('Insufficient wallet balance')
        if(a+spent>30000) return fail('₹300 daily limit exceeded')
        if(op==='prepare'){
          const t = randomUUID()
          run('UPDATE events SET token=NULL WHERE wallet=? AND at IS NULL',w)
          run('INSERT INTO events(wallet,id,merchant,amount,token,expires) VALUES(?,?,?,?,?,?)',w,id,m,a,t,now+30000)
          return {ok:true,token:t}
        }
        if(m==='shop')shop.reserve(input)
        run('UPDATE sessions SET balance=balance-?,version=version+1 WHERE wallet=?',a,w)
        run('UPDATE events SET at=? WHERE wallet=? AND id=?',now,w,id)
        return paid
      }
      const result = processRequest()
      const receipts = db.prepare('SELECT e.id,e.merchant,e.amount,e.at,c.sku FROM events e LEFT JOIN carts c ON c.wallet=e.wallet AND c.id=e.id WHERE e.wallet=? AND e.at IS NOT NULL AND e.merchant IS NOT NULL ORDER BY e.at DESC,e.rowid DESC LIMIT 100').all(w)
      const loads = db.prepare('SELECT id,amount,at FROM events WHERE wallet=? AND merchant IS NULL ORDER BY at DESC,rowid DESC LIMIT 100').all(w)
      if(op==='status'||op==='confirm'||op==='fund'){
        const entry=get('SELECT id,merchant,amount,at FROM events WHERE wallet=? AND id=? AND at IS NOT NULL',w,id)
        if(entry){
          const rows=entry.merchant?receipts:loads
          if(!rows.some(r=>r.id===id))rows.push(entry)
        }
      }
      const daily=db.prepare('SELECT CAST((at+19800000)/86400000 AS INT) day,merchant,SUM(amount) amount FROM events WHERE wallet=? AND at>=? AND merchant IS NOT NULL GROUP BY day,merchant').all(w,midnight-86400000)
      const today=Math.floor((now+19800000)/86400000)
      result.state={...account(),spent:daily.reduce((s,r)=>s+(r.day===today?r.amount:0),0),receipts,loads,daily}
      if(op==='ask'){
        guard(typeof input.text==='string'&&input.text.length<=300,'bad_question')
        result.reply=memory.ask(w,input.text,result.state)
      }
      db.exec('COMMIT')
      return result
    } catch(e) { db.exec('ROLLBACK'); throw e }
  }
  async function dispatch(op,input){
    guard(uuid(input?.wallet),'invalid_wallet')
    if(op==='search')return shop.search(input)
    return request(op,input)
  }
  return {request,dispatch,close:()=>db.close()}
}
export function startServer(provider){
  const ledger=makeLedger(process.env.DB_PATH || fileURLToPath(new URL('./demo.sqlite',import.meta.url)),Date.now,provider)
  const port=Number(process.env.PORT||4173)
  let requests=0,peak=0,nextLookup=0,looking=false
  const server=createServer(async(req,res)=>{
    peak=Math.max(peak,process.memoryUsage.rss());requests++
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; media-src 'self' blob:")
    res.setHeader('Referrer-Policy','no-referrer')
    const json=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
    const error=(code,message)=>json(code,{ok:false,error:message,state:null})
    try {
      const path=new URL(req.url,'http://localhost').pathname
      if(path==='/bench/metrics'&&process.env.BPAY_BENCH==='1') return json(200,{requests,peakSampledRSS:peak,...process.memoryUsage()})
      if(path.startsWith('/api/')){
        if(req.method!=='POST'||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')) return error(400,'POST JSON required')
        if(req.headers.origin && !['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin)) return error(403,'Same origin only')
        const limit=['/api/search','/api/market'].includes(path)?1401000:8192
        req.setEncoding('utf8')
        let body=''
        for await(const chunk of req){body+=chunk;if(body.length>limit)return error(413,'Request too large')}
        let input
        try{input=JSON.parse(body)}catch{return error(400,'Invalid JSON')}
        if(path==='/api/market'){
          if(process.env.BPAY_PHONE_SEARCH!=='1'||!process.env.GEMINI_API_KEY)return error(503,'gemini_unavailable')
          if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||!/^((127\.0\.0\.1)|localhost)(:\d+)?$/.test(req.headers.host)||req.headers.origin!=='http://'+req.headers.host)return error(403,'loopback_only')
          if(looking||Date.now()<nextLookup)return error(429,'wait_before_search')
          looking=true
          nextLookup=Date.now()+1500
          try{return json(200,await market(input))}finally{looking=false}
        }
        if(path==='/api/search'&&input?.mode==='gemini'&&!provider){
          if(!process.env.GEMINI_API_KEY||!process.env.BPAY_SEARCH_SECRET)return error(503,'Gemini not configured')
          if(req.headers['x-search-secret']!==process.env.BPAY_SEARCH_SECRET)return error(403,'Provider access denied')
        }
        return json(200,await ledger.dispatch(path.slice(5),input))
      }
      const file=resolve(root,'.'+(path==='/'?'/index.html':decodeURIComponent(path)))
      const type=types[extname(file)]
      if(!file.startsWith(root)||!type||!['GET','HEAD'].includes(req.method))return error(404,'Not found')
      const data=await readFile(file)
      res.writeHead(200,{'Content-Type':type});res.end(data)
    }catch(e){
      if(e instanceof Issue)return error(e.status,e.code)
      error(e.code==='ENOENT'?404:500,'Request failed')
    }
  }).listen(port,process.env.HOST||'127.0.0.1',()=>console.log('B Pay test credits only • http://localhost:'+port))
  server.on('close',ledger.close)
  return server
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url)startServer()
