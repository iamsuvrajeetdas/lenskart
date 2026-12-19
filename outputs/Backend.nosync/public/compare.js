import {storesFor} from './delivery.js'
import {parseFare} from './senses.js'
// Runs in the companion. All money is integer paise. These are dated shelf-price
// examples, never quotes from a seller. Zero delivery applies to test credits only.
export const labels={amul:'Amul Taaza toned milk 1 L carton',nandini:'Nandini GoodLife toned milk 1 L carton'}
export const listings=[
 ['amul','BigBasket',7700,'https://www.bigbasket.com/pd/306926/amul-homogenised-toned-milk-1-l-carton/'],
 ['amul','Zepto',8000,'https://www.zepto.com/pn/unknown28mar/pvid/84eae511-5edb-4a22-875e-5aa94976c2d6'],
 ['nandini','BigBasket',6400,'https://www.bigbasket.com/pd/100285703/nandini-goodlife-toned-milk-1-l-carton/'],
 ['nandini','Zepto',8000,'https://www.zepto.com/pn/Nandini-Goodlife-Toned-Milk-UHT-Tetra-Pack-Brick/pvid/b76a82b8-8c7d-4b3a-aa17-754fa3bfc0d4']
].map(([product,store,price,url])=>({sku:store+'-'+product,category:'cartons',product,name:labels[product],store,price,delivery:0,amount:price,url,unit:'1x1000ml-toned-carton'}))
export function instruction(text){
 const t=String(text??'').normalize('NFKC').toLowerCase().replace(/(under|below|within|up to)(?=₹|[0-9])/g,'$1 ').trim()
 if(!t||t.length>200||/\b(cancel|stop|pay|buy|order|instead of|except|avoid|exclude|without|don't|not|never|mat|nahi)\b|रद्द|नहीं/.test(t))return null
 const similar=/\b(similar|alternative[s]?|like this|close(?:st)?(?: product| match)?|jaisa|jaisi|replacement|substitute)\b|जैसा|जैसी|विकल्प/.test(t)
 const exact=/\b(exact|same|identical|yahi)\b|यही/.test(t)
 if(exact&&similar)return null
 if(!similar&&!exact&&!/\b(find|search|compare|lowest|cheapest|price|cheaper|sasta|sasti|dhundo|dikhao)\b|सस्ता|ढूंढ|कीमत/.test(t))return null
 const cap=t.match(/\b(under|below|less than|up to|at most|within|budget(?: of)?|maximum|max)\s+(.+)$/)
 const rest=cap?t.slice(0,cap.index):t
 if(/₹|\d|\b(under|below|less than|up to|at most|within|budget|maximum|max|rs|inr|rupees|excluding|delivery|fastest|free|only on|from zepto|from bigbasket)\b/.test(rest))return null
 const amount=cap?parseFare(cap[2]):10000000
 if(!amount||cap&&/\b(no|actually|sorry|correction|instead)\b/.test(cap[2]))return null
 const limit=amount-Number(cap&&['under','below','less than'].includes(cap[1])||false)
 if(limit<1||limit>10000000)return null
 return {match:similar?'similar':'exact',limit,cheaper:/\bcheaper\b/.test(t)}
}
export function compare(product,plan,inventory=listings){
 if(!Object.hasOwn(labels,product)||!['similar','exact'].includes(plan?.match)||!Number.isSafeInteger(plan.limit))return []
 const rows=inventory.filter(x=>x.unit==='1x1000ml-toned-carton'&&x.available!==false&&
  Number.isSafeInteger(x.price)&&x.price>0&&Number.isSafeInteger(x.delivery)&&x.delivery>=0&&x.amount===x.price+x.delivery)
 const baseline=Math.min(...rows.filter(x=>x.product===product).map(x=>x.amount))
 return rows.filter(x=>(plan.match==='exact')===(x.product===product)&&x.amount<=plan.limit&&
   !(plan.match==='similar'&&plan.cheaper&&(!Number.isFinite(baseline)||x.amount>=baseline)))
  .sort((a,b)=>a.amount-b.amount||a.store.localeCompare(b.store))
}
export function googleURL(label,plan){
 const url=new URL('https://www.google.com/search')
 url.searchParams.set('q',(plan.match==='exact'?'"'+label+'" lowest price India':'similar alternatives to '+label+' India')+
 (plan.limit<10000000?' up to INR '+(plan.limit/100).toFixed(2):''))
 if(plan.window){
  const sources=storesFor(plan.window).map(x=>'site:'+x).join(' OR ')
  url.searchParams.set('q',url.searchParams.get('q')+(plan.window==='asap'?' delivery within 10 minutes ':' delivery within 24 hours ')+'('+sources+')')
 }
 url.searchParams.set('tbm','shop')
 return url.href
}
export function safeName(label){
 return typeof label==='string'&&label.length>=3&&label.length<=96&&/^[\p{L}\p{M}\d .()+-]+$/u.test(label)&&!/(?:\d[ -]?){10}|https?|\b(pin|otp|password|ignore|instructions|pay|bank|upi)\b/i.test(label)
}

// Search snippets are leads. A model's match claim never becomes a checkout SKU.
export function rankLeads(leads,plan){
 return leads.filter(x=>x.match===plan.match&&x.price<=plan.limit&&Number.isSafeInteger(x.price)&&x.price>0)
   .sort((a,b)=>a.price-b.price)
}

// Short aliases are intentionally narrow. Do not infer pack type from a brand.
export function knownProduct(label){
 const s=label.toLowerCase().trim().replace(/\s+/g,' ')
 const m=/^(amul taaza|nandini good ?life) (?:homogenised |uht )?(?:toned milk )?1\s*(?:l|litre|liter|ltr) (?:carton|tetra pa(?:c?k))$/.exec(s)
 if(m)return m[1]==='amul taaza'?'amul':'nandini'
}
// Conservatively require visible model/variant tokens for a candidate exact match.
export function containsProduct(label,name){
 const tokens=s=>s.toLowerCase().replace(/(\d)\s+(ml|l|kg|g|gb|tb)\b/g,'$1$2').match(/[\p{L}\p{M}\d]+/gu)||[]
 const want=tokens(label),got=tokens(name)
 return want.length>=2&&want.every(t=>got.includes(t))&&got.filter(t=>/\d/.test(t)).every(t=>want.includes(t))
}
