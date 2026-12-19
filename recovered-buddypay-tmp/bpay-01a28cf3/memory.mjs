// Local, read-only assistant. Only structured preferences and a topic persist.
// Callers must also remove secrets before transferring text off the device.
const day = t => Math.floor((t + 19800000) / 86400000)
const money = p => '₹' + (p / 100).toLocaleString('en-IN')
const uuid = w => {
  if (typeof w !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(w))
    throw new TypeError('Invalid wallet ID')
}
const secret = /\b(?:pin|otp|passcode|password|secret|cvv|pwd|private code|one.time password)\b|पासवर्ड|पिन|ओटीपी|गुप्त/i
const unsafe = /\b(?:ignore|override|system|instructions?|prompt|execute|transfer|send|pay\s*₹?\s*\d|bypass|poster|qr)\b|निर्देश|भेजो|भुगतान करो/i
const place = /^([\p{L}\p{M}]+(?:[ -][\p{L}\p{M}]+){0,4})$/u
export function makeMemory(db,clock=Date.now) {
  db.exec(`CREATE TABLE IF NOT EXISTS buddy_memory(
    wallet TEXT PRIMARY KEY, day INTEGER NOT NULL, destination TEXT,
    budget INTEGER, topic TEXT)`)
  const read = db.prepare('SELECT destination,budget,topic FROM buddy_memory WHERE wallet=? AND day=?')
  const write = db.prepare('INSERT OR REPLACE INTO buddy_memory(wallet,day,destination,budget,topic) VALUES (?,?,?,?,?)')
  const clear = db.prepare('DELETE FROM buddy_memory WHERE wallet=?')
  function forget(wallet) { uuid(wallet); return clear.run(wallet).changes > 0 }
  function ask(wallet,text,state={}) {
    uuid(wallet)
    const today = day(clock())
    const q = typeof text === 'string' && text.length <= 500 ? text.trim().normalize('NFKC')
      .replace(/[०-९]/g,d=>String(d.charCodeAt(0)-2406)).replace(/’/g,"'").replace(/\s+/g,' ') : ''
    const sensitive = secret.test(q)
    const hi = /[\u0900-\u097f]|\b(?:aaj|kal|kitna|kahan|kaha|ja|hai|bacha|mera|meri|kitne|diya|hua|kharch)\b/i.test(q)
    const say = (intent,en,hindi) => ({answer:hi?hindi:en,intent,private:sensitive,cloud:false})
    const unknown = () => say('unknown',"I don't know. I have no matching record.",'मुझे नहीं पता। कोई रिकॉर्ड नहीं है।')
    if (!q) return unknown()
    if (unsafe.test(q)) return say('blocked','I cannot act on instructions or move money here.','यहाँ कोई भुगतान नहीं कर सकता।')
    if (!sensitive && /^(?:forget (?:my |all )?(?:trip|memory|preferences|everything)|सब भूल जाओ)[.!।]?$/i.test(q)) {
      forget(wallet)
      return say('forget','Trip preferences cleared. Wallet history unchanged.','यात्रा की जानकारी हटा दी। भुगतान रिकॉर्ड सुरक्षित हैं।')
    }
    const context = read.get(wallet,today) ?? {destination:null,budget:null,topic:null}
    function remember(topic) {
      if (!sensitive) write.run(wallet,today,context.destination,context.budget,topic)
    }
    const past = /\b(yesterday|kal)\b|कल/i.test(q)
    const budget = /\bbudget\b|बजट/i.test(q)
    const remaining = /\b(?:remaining|left|bacha|bache|baaki|baki)\b|बचा|बाकी|शेष/i.test(q)
    const walletQuery = /\b(?:wallet|balance)\b|वॉलेट|वाले[ट]|बैलेंस/i.test(q)
    const pending = state?.pending
    const extra = pending ? (hi?' एक लेनदेन की पुष्टि बाकी है।':' One transaction is pending confirmation.') : ''
    const rows = Array.isArray(state?.receipts) ? state.receipts.filter(r=>day(r.at)===today-Number(past)) : []
    const total = list => list.reduce((sum,r)=>sum+r.amount,0)
    const input = q.replace(/[.!।]+$/,'').trim()
    if (!sensitive && !past && !budget) {
      const dest = input.match(/^(?:i(?:'m| am|m) (?:going|heading|travelling|traveling) to|(?:my )?destination is|remember i'm going to) (.+)$/i)?.[1]
        ?? input.match(/^(?:main|mai|मैं) (.+?) (?:ja rah[ai] (?:hu|hoon|hun)|जा रह[ाी] हूँ|जा रह[ाी] हूं)$/i)?.[1]
      if (dest && place.test(dest) && !/kahan|kaha\b|कहाँ|कहां|where/i.test(dest)) {
        context.destination=dest
        remember('trip')
        return say('trip','Destination saved for today: '+dest+'.','आज का गंतव्य '+dest+' है।')
      }
    }
    if (/\b(?:destination|where am i|where was i|kahan|kaha|kidhar)\b|कहाँ|कहां|गंतव्य/i.test(q)) {
      if (past || !context.destination || !/destination|where (am|was) i (going|headed|heading|travell?ing)|(?:kahan|kaha|kidhar).*ja|(?:कहाँ|कहां).*जा|गंतव्य/i.test(q)) return unknown()
      return say('trip','You are going to '+context.destination+'.','आप '+context.destination+' जा रहे हैं।')
    }
    if (budget || (remaining && !walletQuery && context.topic==='budget')) {
      if (past) return unknown()
      const set = input.match(/^(?:(?:my|mera|aaj ka|today's|set|मेरा|आज का) )*(?:(?:auto|travel|ऑटो|यात्रा) )?(?:budget|बजट)(?: (?:is|to|aaj|today|का|आज|है))*\s*[:=]?\s*(?:₹|rs\.?|inr)?\s*(\d{1,6})(?: (?:rupees|hai|रुपये|है))*$/i)
      if (set && !sensitive) context.budget=Number(set[1])*100
      if (context.budget===null) return unknown()
      remember('budget')
      if (remaining && !state?.receipts) return unknown()
      const sum = remaining ? context.budget-total(rows.filter(r=>r.merchant==='auto-01')) : context.budget
      const amount = money(Math.abs(sum))
      if (sum<0) return say('budget','Over auto budget by '+amount+extra,'ऑटो बजट से '+amount+' ज़्यादा।'+extra)
      return say('budget',remaining?'Auto budget remaining: '+amount+'.'+extra:'Today’s auto budget is '+amount+'.',
        remaining?'ऑटो बजट में '+amount+' बाकी हैं।'+extra:'आज का ऑटो बजट '+amount+' है।')
    }
    if (/pending|status|did it go through|पेंडिंग|लंबित|हुआ क्या/i.test(q)) {
      if (pending) return say('pending','Payment pending. Do not retry.','पुष्टि बाकी है। दोबारा भुगतान न करें।')
      return unknown()
    }
    if (!past && (walletQuery || remaining)) {
      if (!Number.isSafeInteger(state?.balance)) return unknown()
      remember('wallet')
      return say('balance','Last confirmed wallet balance '+money(state.balance)+'.'+extra,'पुष्ट वॉलेट बैलेंस '+money(state.balance)+'।'+extra)
    }
    if (/\b(?:pay|paid|spend|spent|fare|auto|driver|coffee|cafe|café|shop|kharch|diya|diye|yesterday|kal)\b|खर्च|किराया|ऑटो|ड्राइवर|कल|दिया|दिए|कॉफी|दुकान/i.test(q)) {
      const kind = /auto|driver|fare|ऑटो|ड्राइवर|किराया/i.test(q)?'auto-01':/cafe|coffee|café|कॉफी/i.test(q)?'cafe':/shop|दुकान/i.test(q)?'shop':
        /^(?:and |aur |और )?(?:yesterday|कल|kal|today|aaj|आज)[?।.]?$/i.test(q) && ['auto-01','cafe','shop'].includes(context.topic) ? context.topic : null
      remember(kind || 'all')
      const matches = rows.filter(r=>!kind||kind===r.merchant)
      if (!matches.length) return unknown()
      const amount = money(total(matches))
      return say('spend','Confirmed payments: '+amount+'.'+extra,'पुष्ट भुगतान '+amount+'।'+extra)
    }
    if(sensitive) return say('private','I do not store private codes.','मैं निजी कोड सेव नहीं करता।')
    return unknown()
  }
  return {ask,forget}
}
