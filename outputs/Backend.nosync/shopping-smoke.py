import os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
 shells=list(Path.home().glob("Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell"))
 b=pw.chromium.launch(executable_path=str(shells[-1]) if shells else None)
 p=b.new_page(viewport={'width':390,'height':844})
 p.set_default_timeout(4500)
 errors=[];requests=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('request',lambda r:requests.append(r.url) if '/api/' in r.url else None)
 p.goto(os.getenv('URL','http://127.0.0.1:4192'))
 def click(k):p.locator('#'+k).click()
 def check(k,text):expect(p.locator('#'+k)).to_contain_text(text)
 def tab(k):p.locator('[data-tab="'+k+'"]').click()
 check('balance','500')
 tab('lab');click('voice')
 qr=p.locator('#code2 img').screenshot()
 tab('wallet');click('shop')
 click('sample');click('action');check('hint','When do you need it?')
 assert not p.is_visible('#shopReview')
 p.select_option('#need','asap');click('action');check('hint','Zepto');check('hint','8 min')
 assert 'BigBasket' not in p.inner_text('#info')
 p.select_option('#need','day')
 assert not p.is_visible('#shopReview')
 print('PASS mandatory deadline, ten-minute filter and invalidation')
 p.set_input_files('#productFile',{'name':'qr.png','mimeType':'image/png','buffer':qr})
 check('hint','QR detected')
 assert not p.is_visible('#uploadConsent')
 print('PASS QR stopped locally')
 if os.getenv('CARTON_REFERENCE'):
  p.set_input_files('#productFile',os.getenv('CARTON_REFERENCE'))
  check('hint','Saved image matched')
 else:click('sample')
 click('action');check('hint','Same product');check('info','BigBasket · ₹77');check('info','Zepto · ₹80')
 assert 'Nandini' not in p.inner_text('#hint')
 print('PASS same product only')
 p.fill('#instruction','Find this exact product under ₹77');click('action')
 check('hint','No matching');assert not p.is_visible('#shopReview')
 p.fill('#instruction','find me a similar product under ₹70');click('action')
 check('hint','Nandini');check('hint','64')
 click('google')
 assert 'similar+alternatives' in p.locator('#info a').get_attribute('href')
 assert not any('propose' in r or 'confirm' in r or 'market' in r for r in requests)
 print('PASS price cap, similar and Google handoff, zero backend searches or payments')
 p.evaluate("""() => {window.SpeechRecognition=class {
 static async available(){return 'available'}
 processLocally=false
 start(){queueMicrotask(()=>this.onresult({results:[[{transcript:'Find something similar under 70'}]]}))}
 abort(){}
 }}""")
 click('shopMic');check('hint','Nandini');check('hint','64')
 click('shopReview');check('title','Nandini');check('action','Approve')
 click('close');check('balance','500')
 assert not any('confirm' in r for r in requests)
 print('PASS simulated local speech and cancel')
 tab('lab');click('offline');tab('wallet');click('shop');p.select_option('#need','day');click('sample');click('action')
 check('info','Offline');assert not p.is_visible('#shopReview')
 click('close');tab('lab');click('offline');tab('wallet')
 click('shop');p.select_option('#need','day');click('sample');click('similar');click('action');click('shopReview')
 check('title','Nandini');check('action','Approve');click('action');check('title','Payment complete')
 click('action');check('balance','436')
 assert len([r for r in requests if 'confirm' in r])==1
 assert not errors,errors
 print('PASS offline review disabled, one explicit ₹64 debit, ₹436 left')
 b.close()
