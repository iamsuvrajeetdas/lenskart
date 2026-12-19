// Headless companion adapter. The caller owns the short-lived capture and
// explicitly presents the image for user consent. No provider keys on device.
import {decoder} from './senses.js'
import {route} from './router.js'
export async function classifyFrame(blob,options){
 if(options?.active!==true)return route()
 const source=await createImageBitmap(blob)
 try{
  const code=decoder()(source)
  const decision=route({...options,codes:code===undefined?[]:code===''?['','']:[code]})
  if(decision.action!=='search_product')return decision
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,768/Math.max(source.width,source.height))
  canvas.width=Math.max(1,Math.round(source.width*scale))
  canvas.height=Math.max(1,Math.round(source.height*scale))
  canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height)
  return {...decision,data:canvas.toDataURL('image/jpeg',.78).split(',')[1]}
 }finally{source.close()}
}
