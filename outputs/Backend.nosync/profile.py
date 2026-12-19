from playwright.sync_api import sync_playwright
import json,sys,subprocess,os
from pathlib import Path
if len(sys.argv)!=3 or sys.argv[2] not in ('--live','--control','--vertex','--aws'):
 sys.exit('Usage: python3 profile.py carton.png --control|--live|--vertex|--aws')
live=sys.argv[2]!='--control'
cmd=['node','shopping-profile.mjs',*sys.argv[1:]]
dest=sys.argv[2][2:]+'-profile.json'
child=subprocess.Popen(cmd,stdout=subprocess.PIPE,text=True)
try:
 port=int(child.stdout.readline())
 with sync_playwright() as pw:
  shells=list(Path.home().glob("Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell"))
  b=pw.chromium.launch(executable_path=str(shells[-1]) if shells else None,args=['--enable-precise-memory-info'])
  p=b.new_page(viewport={'width':390,'height':844})
  p.on('pageerror',lambda e:print('Error:',e))
  p.goto('http://127.0.0.1:'+str(port))
  p.wait_for_selector('body[data-ready="yes"]')
  runs=[]
  for _ in range(1 if live else 12):
   p.click('#start')
   p.wait_for_function("!document.querySelector('#pay').hidden||!!document.querySelector('output').textContent")
   if p.is_visible('#pay'):p.click('#pay')
   p.wait_for_function("!!document.querySelector('output').textContent")
   run=json.loads(p.inner_text('output'))
   runs.append(run)
   Path(dest).write_text(json.dumps(runs,indent=2,ensure_ascii=False))
   if 'error' in run:print(run['error']);sys.exit(2)
   print(round(run['clickToReceipt'],2),run['receipt']['remaining'])
  b.close()
finally:
 child.terminate();child.wait()
