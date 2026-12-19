// Run from any directory with a path to new, labelled input.
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
if(process.argv[2])process.argv[2]=resolve(process.argv[2])
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
await import('./eval.mjs')
if(!process.exitCode)await import('./build.mjs')
