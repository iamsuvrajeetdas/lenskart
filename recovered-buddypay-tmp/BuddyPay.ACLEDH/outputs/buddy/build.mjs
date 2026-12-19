import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
let html=fs.readFileSync('shell.html','utf8')
for (const [k,v] of Object.entries({VENDOR:'vendor/jsQR.js',ENGINE:'engine.js',SKILLS:'skills.js',UI:'ui.js'})){
 html=html.replace('/*'+k+'*/',()=>fs.readFileSync(v,'utf8'))
}
fs.writeFileSync('../Buddy-Pay.html',html+'\n<!-- jsQR 1.4.0\n'+fs.readFileSync('vendor/LICENSE','utf8')+'\n-->')
