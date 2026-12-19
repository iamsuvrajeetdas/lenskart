"""Optional real-browser checks. Requires Playwright for Python and Chromium."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import time,json,uuid
base=Path('/Users/suvrajeet/Documents/ChatGPT/Lenskart/outputs/Offline.nosync/buddy')
trace=[]
def check(label,target,expected):
    t=time.monotonic()
    event=dict(input=label,tool=target,expected=expected,costPaise=0,severity="blocker",verifier="fail")
    trace.append(event)
    try:
        expect(p.locator(target)).to_contain_text(expected,timeout=2600)
        event["verifier"]="pass"
    finally:event['ms']=round((time.monotonic()-t)*1000,2)
def click(s):
    p.locator(s).click(timeout=3000)
def approve():
    click('#accept')
    p.wait_for_timeout(600)
    click('#accept')
def run():
    p.set_default_timeout(3200)
    p.on('pageerror',lambda e:print("Browser error",e))
    p.goto('http://10.211.101.70:8765/ClyMEP7WsUS5k_kz')
    check('Empty wallet','#message','fictional bank')
    click('#add');click('#accept')
    check('Phone link','#message','linked')
    click('#add');click('#accept')
    check('Load 500','#bal','₹500')
    p.locator('#photo').set_input_files(str(base/'Buddy-Demo-QR.png'))
    check('Photo import','#message','decoded')
    p.fill('#amount','120');click('#review')
    check('Readback','#title','Ramesh Auto')
    click('#change');p.fill('#amount','110')
    click('#controls summary');p.select_option('#fault','lost')
    click('#review');check('Correction','#total','₹110')
    approve();check('Response hidden','#hold','₹390')
    click('#connection');check('Network off','#connection','Offline')
    p.reload();check('Restart','#hold','₹110 pending')
    click('#connection');click('#sync');check('Recovery','#bal','₹390')
    click('[data-tab="shop"]');click('#catalog button >> nth=0')
    check('Milk and fee','#total','₹85')
    approve();check('Order','#bal','₹305')
    p.fill('#cmd','buy cable on amazon');click('#ask')
    check('Keyword purchase','#total','₹99')
    approve();check('Shared balance','#bal','₹206')
    click('[data-tab="fare"]');p.fill('#amount','7');click('#review')
    check('Cap enforced','#message','daily cap')
    click('[data-tab="history"]');check('Matching receipt','#list','Merchant credited ₹110')
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert set(requests)=={'http://10.211.101.70:8765/ClyMEP7WsUS5k_kz'}
    print(len(trace),'checks passed, only local demo page requested')
with sync_playwright() as api:
    browser=api.chromium.launch(channel='chrome')
    p=browser.new_page(viewport={"width":390,"height":844})
    requests=[]
    p.on("request",lambda r:requests.append(r.url) if r.url.startswith('http') else None)
    try:run()
    finally:
        saved=base/'runs'/('browser-'+str(uuid.uuid4())+'.json')
        saved.parent.mkdir(exist_ok=True)
        saved.write_text(json.dumps(trace,indent=2))
        browser.close()
