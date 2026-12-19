from playwright.sync_api import sync_playwright,expect
import os
with sync_playwright() as pw:
 from pathlib import Path
 shells=list(Path.home().glob("Library/Caches/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell"))
 b=pw.chromium.launch(executable_path=str(shells[-1]) if shells else None)
 c=b.new_context(viewport={'width':390,'height':844})
 p=c.new_page()
 p.set_default_timeout(4500)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:print('Browser:',m.text) if m.type=='error' else None)
 p.goto(os.getenv('URL','http://127.0.0.1:4173'))
 def click(k):p.locator('#'+k).click()
 def check(k,text):expect(p.locator('#'+k)).to_contain_text(text)
 def lab():p.locator('[data-tab="lab"]').click()
 def home():p.locator('[data-tab="wallet"]').click()
 check('balance','500')
 p.screenshot(path='home.png')
 lab();click('voice')
 p.locator('#code2 img').screenshot(path='qr.png')
 home()
 click('auto');p.fill('#amount','180');click('action');check('info','180')
 click('back');p.fill('#amount','Nahi, एक सौ साठ');click('action');check('info','160')
 p.screenshot(path='review.png')
 click('action');check('title','Payment complete');click('action');check('balance','340')
 print('PASS corrected fare')
 lab();click('lost');home()
 p.set_input_files('#file','qr.png')
 check('info','85');click('action');check('title','Transfer pending')
 p.evaluate("navigator.serviceWorker.ready.then(()=>true)")
 c.set_offline(True);p.reload();check('notice','255');check('balance','340')
 print('PASS QR import, lost response, offline restart')
 c.set_offline(False);click('sync');check('balance','255');check('notice','Confirmed once')
 click('cafe');check('hint','daily');click('action')
 click('add');p.fill('#amount','50');click('action');click('action');check('title','Credits added');click('action');check('balance','305')
 print('PASS reconciliation, daily limit, topup')
 lab();click('offline');home();click('auto');p.fill('#amount','12');click('action');check('title','Draft saved');click('action')
 click('sync');check('notice','Review again')
 p.click('#notice button');check('info','12');click('close')
 check('balance','305')
 print('PASS offline draft, no replay')
 assert not errors,errors
 c.close()
 p2=b.new_page(viewport={'width':360,'height':780})
 p2.set_default_timeout(12000)
 p2.on('pageerror',lambda e:errors.append(str(e)))
 p2.add_init_script("""Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async ()=>{
  const img=new Image();img.src='/coffee.svg';await img.decode()
  const canvas=document.createElement('canvas');canvas.width=canvas.height=410
  const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0)
  const stream=canvas.captureStream(10);window.testTrack=stream.getTracks()[0]
  setTimeout(()=>ctx.drawImage(img,0,0),120)
  return stream
 }})
 window.SpeechSynthesisUtterance=class {constructor(text){this.text=text}}
 Object.defineProperty(window,'speechSynthesis',{value:{
  getVoices(){return [{lang:'en-IN',localService:true}]},
  speak(u){window.speech=u;if(!window.fare)setTimeout(()=>u.onend(),1100)}, cancel(){}
 }})
 window.SpeechRecognition=class LocalSpeech {
  processLocally=false
  static async available(){return 'available'}
  start(){this.onspeechstart();setTimeout(()=>this.onresult({results:[[{transcript:String(window.fare||'')||'one sixty'}]]}),30)}
  abort(){}
 }
 """)
 p=p2
 p.goto(os.getenv('URL','http://127.0.0.1:4173'))
 check('balance','500')
 click('scan');check('hint','differs');click('close');print('PASS spoken and fixed fare conflict');p.evaluate('window.fare=85');click('scan');check('info','85')
 assert p.evaluate('testTrack.readyState')=='ended'
 expect(p.locator('#action')).to_be_disabled()
 p.evaluate("document.querySelector('#action').click()")
 p.evaluate('window.speech.onend()')
 check('action','Pay ₹85');check('balance','500')
 click('close')
 p.reload();check('balance','500');click('auto');click('mic');check('info','160')
 check('action','Pay ₹160')
 p.wait_for_timeout(15500)
 check('hint','expired');click('close');check('balance','500')
 print('PASS simulated video scan, track release, synthetic speech, early click and expiry')
 click('auto');p.fill('#amount','250');click('action');check('action','Approve on phone')
 click('action');check('title','Payment complete');click('action');check('balance','250')
 click('ask');p.fill('#query','ऑटो पर कितना खर्च हुआ');click('action');check('info','250')
 assert not errors,errors
 print('PASS phone escalation and local assistant')
 b.close()
