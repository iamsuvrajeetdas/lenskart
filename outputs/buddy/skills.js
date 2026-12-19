'use strict'
// Exact grammar only. Unknown input remains local and never becomes an executable action.
function command(text){
 if(typeof text!=='string'||text.length>90)return {op:'ask'}
 const line=text.trim().toLowerCase().replace(/\s+/g,' ')
 if(/^(balance|kitna bacha|balance batao|बाकी कितना है|history)$/.test(line))return {op:'balance'}
 if(/^(cancel|rehne do|रद्द करो)$/.test(line))return {op:'cancel'}
 const m=/^(?:buy|order) ([a-z]+)(?: x([1-9]\d?))? (?:on|from) ([a-z]+)$/.exec(line)
 if(m)return {op:'buy',store:m[3],sku:m[1],qty:Number(m[2]||1)}
 return {op:'ask'}
}
if(typeof module!=='undefined')module.exports=command
