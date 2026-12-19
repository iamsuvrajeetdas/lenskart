// A single, simulated wear session. No Bluetooth, vendor SDK, live funds or network.
// Only call input() from the test fixture. Source strings do not authenticate hardware.
import wallet from '../buddy/engine.js'
export class Bridge {
 constructor(){
  this.wallet=wallet.init()
  this.tools=[]
  this.session=0;this.version=0;this.phase='idle';this.lastSeq=0;this.held=false
  this.apply('link',0);this.apply('fund',0,{amount:'500'})
 }
 apply(op,now,props={}){
  const result=wallet.run(this.wallet,{op,actor:'owner',...props},now)
  this.tools.push(...result.trace)
  this.wallet=result.state
  return result.view.code
 }
 end(code,now){
  if(this.wallet.proposal)this.apply('cancel',now)
  this.phase='ended'
  return code
 }
 input(e,now){
  this.tools=[]
  const begin=performance.now()
  const outcome=this.receive(e,now)
  this.tools.push({tool:'bridge.'+e.kind,costPaise:0,ms:performance.now()-begin,verifier:outcome})
  return outcome
 }
 receive(e,now){
  if(e.source!=='fixture'||e.session!==this.session||!Number.isSafeInteger(now))return 'ignored'
  if(e.kind==='restart'){
   this.wallet=JSON.parse(JSON.stringify(this.wallet))
   this.apply('restart',now);this.phase='ended';this.session++
   return this.wallet.pending?'pending':'restored'
  }
  if(e.kind==='check')return this.apply('sync',now)
  if(e.kind==='offline'||e.kind==='online'){
   if(this.phase!=='idle')this.end('cancel',now)
   return this.apply(e.kind,now)
  }
  if(e.kind==='loss'||e.kind==='cancel')return this.end('cancelled',now)
  if(this.phase==='ended')return 'ignored'
  if(this.phase==='capture'&&now-this.start>=5000)return this.end('timeout',now)
  if(this.phase==='armed'&&now-this.armedAt>=wallet.limits.ttl)return this.end('expired',now)
  if(e.kind==='down'||e.kind==='up'){
   if(!Number.isSafeInteger(e.seq)||e.seq<=this.lastSeq||!Number.isSafeInteger(e.at)||e.at>now||now-e.at>1000)return 'ignored'
   this.lastSeq=e.seq
   if(e.kind==='up'){this.held=false;return 'released'}
   if(this.held)return 'ignored'
   this.held=true
   if(this.phase==='idle'){
    this.phase='capture';this.session++;this.start=now
    return 'capture_and_listen'
   }
   if(this.phase!=='armed'||e.at<=this.armedAt)return 'ignored'
   this.phase='ended'
   return this.apply('confirm',now,{revision:this.version,fault:e.fault})
  }
  if(e.kind==='done'&&this.phase==='speaking'&&e.version===this.version){
   const result=this.apply('finished',now,{revision:this.version})
   if(result!=='armed')return this.end(result,now)
   this.phase='armed';this.armedAt=now
   return result
  }
  if(e.kind==='qr'&&this.phase==='capture'){
   if(!Array.isArray(e.codes)||e.codes.length!==1||this.qr)return this.end('ambiguous',now)
   this.qr=e.codes[0]
  }else if(e.kind==='fare'&&['capture','speaking','armed'].includes(this.phase)){
   if(e.ambiguous||!wallet.parse(e.amount))return this.end('clarify',now)
   this.amount=e.amount
  }else return 'ignored'
  if(!this.qr||!this.amount)return 'waiting'
  const result=this.apply('pay',now,{qr:this.qr,amount:this.amount})
  if(result!=='review')return this.end(result,now)
  this.version=this.wallet.revision;this.phase='speaking'
  return 'read_back'
 }
}
