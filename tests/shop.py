"""Simulate an in-place upgrade to 0.6.0 and pet shop use with two cats."""
import mimetypes, sys, zipfile, base64, json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('PAW_CHROMIUM') or
        ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None), args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':390,'height':845})
    page.set_default_timeout(12000)
    errors=[]
    page.on('pageerror',lambda e: (errors.append(str(e)),print('ERR',e)))
    page.on('dialog',lambda a:a.accept())
    apk=zipfile.ZipFile(sys.argv[1])
    def serve(route):
        path='assets/'+route.request.url.split('/')[-1]
        if path in apk.namelist():
            route.fulfill(body=apk.read(path),content_type=mimetypes.guess_type(path)[0])
        else: route.abort()
    page.route('https://app.test/**',serve)
    page.add_init_script("""window.Diary={account:()=>'example',configured:()=>true,opened:()=>{},
      allowed:()=>true,exact:()=>false,read:()=>localStorage.data||'',
      write:v=>{if(window.noSpace)return false;localStorage.data=v;return true},schedule:v=>{window.eventsList=JSON.parse(v);return true}}""")
    page.goto('https://app.test/index.html')
    def read():return page.evaluate('validate(Diary.read())')
    def click(a):page.locator('[data-do="'+a+'"]').first.click()
    def fill(a,v):page.fill('[name="'+a+'"]',v)
    def select(a,v):page.select_option('[name="'+a+'"]',v)
    def save():page.locator('form button[type=submit]').click()
    def screen(s):
        if os.getenv("PAW_TEST_SCREENSHOTS")=="1":page.screenshot(path='../check-'+s+'.png')
    def total(v):assert page.inner_text('#shopTotal')==page.evaluate('v=>money(v)',v),page.inner_text('#shopTotal')
    page.evaluate("""()=>{
      const first={name:'نمونه',nick:'',born:'2023-08-05',medical:'note',owner:'A',breed:'X',sex:1,color:'grey',fixed:false,
        photo:'',meds:['A','B','C'],medColors:[1,0,2],hidden:[1],times:{0:'10:30'},review:'23:30',reviewOn:true,wTime:'10:00',weightOn:true,
        activities:[{date:today(),time:'09:45',alert:false,cost:300000,detail:'visit',done:true,color:0,type:0}],
        care:[{type:0,name:'vaccine',start:today(),next:offset(today(),21),time:'15:00'}],
        days:{},types:[{i:1,name:'custom'}],plan:{mode:'grams',dry:30,wet:40},
        feedings:[{name:'dry',time:'09:00',kind:0,id:'0123456789abcdef',g:10,alert:true}]}
      for(let i=0;i<60;i++){
       first.days[offset(today(),-i)]={weight:2.5-i/100,water:2,score:5,
       logs:[{name:'dry',slot:'0123456789abcdef',kind:0,i:0,g:10,time:'09:00'},{name:'wet',kind:5,i:1,g:15,time:'11:00'}],
       rx:[{id:0,time:'10:30',v:1,unit:'mg'},{id:1,time:'12:00',v:1,unit:'mL'}],
       notes:[{type:5,text:'groom',unit:'',value:0}]}
      }
      first.days[offset(today(),-3)].notes.push({type:6,text:'old',unit:'ریال',value:500000},{type:6,text:'no currency',unit:'',value:70000})
      db.cats=[first,{...first,name:'Second',days:{}}];day=today();tab='home';bind();sync()
    }""")
    before=read()
    apk.close()
    apk=zipfile.ZipFile(Path(__file__).resolve().parents[1]/'PawDiary.apk')
    page.reload()
    assert read()==before
    click('health');screen('shop-health');click('shop');total(0)
    click('addPurchase')
    fill('item','غذای خشک کیتن');fill('qty','۱٫۵');fill('paid','۱٬۲۰۰٬۰۰۰')
    select('qtyUnit','1');save()
    assert 'صحیح' in page.inner_text('[role=alert]')
    select('qtyUnit','0')
    page.evaluate('window.noSpace=true');save();assert read()==before
    page.evaluate('window.noSpace=false');save();total(1200000)
    click('addPurchase');fill('item','پوچ');fill('qty','۳');select('qtyUnit','1');fill('paid','۲۷۰,۰۰۰')
    fill('purchaseDate',page.evaluate('jal(offset(today(),-4))'))
    screen('purchase');save();total(1470000)
    screen('shop')
    current=read()
    assert current['cats'][0].pop('purchases')[0]['quantity']==1.5
    assert current==before
    page.reload();click('health');click('shop');total(1470000)
    click('editPurchase-0');fill('paid','1,250,000');save();total(1520000)
    backup=read()
    click('editPurchase-1');click('deletePurchase');total(1250000)
    page.evaluate("d=>restoreData(d)",base64.b64encode(json.dumps(backup).encode()).decode())
    assert read()==backup
    click('health');click('shop');total(1520000)
    click('health');click('notes')
    assert '۵۰٬۰۰۰' in page.inner_text('#noteTotal')
    select('type','6');fill('text','کرایه');fill('value','۱۲٬۳۴۵٬۶۷۸');save()
    assert '۱۲٬۳۹۵٬۶۷۸' in page.inner_text('#noteTotal')
    assert '۱۲٬۳۴۵٬۶۷۸ تومان' in page.inner_text('.dayNotes')
    page.locator('summary').click();page.locator('#noteTotal').scroll_into_view_if_needed();screen('notes')
    page.reload();click('health');click('notes');assert '۱۲٬۳۹۵٬۶۷۸' in page.inner_text('#noteTotal')
    page.locator('summary').click()
    click('expenseDay-'+page.evaluate('offset(today(),-3)'));assert '500000' not in page.inner_text('.dayNotes') and '۵۰۰٬۰۰۰' in page.inner_text('.dayNotes')
    click('profile');click('profileMenu');click('cat1');click('health');click('shop');total(0)
    click('profile');click('profileMenu');click('cat0');click('profile');click('profileMenu');click('dark')
    for w in [320,390]:
        page.set_viewport_size({'width':w,'height':740})
        for lang in range(2):
            click('lang')
            for k in ['health','shop','addPurchase','shop','editPurchase-1','health','notes']:
                click(k)
                overflow=page.evaluate("Array.from(document.querySelectorAll('.pd *')).filter(x=>x.scrollWidth>x.clientWidth+1&&x.clientWidth).map(x=>x.className)")
                assert not overflow,(w,k,overflow)
                if k=='shop' and w==320 and lang==0:screen('darkshop')
    assert not errors
    print('PASS prior release to 0.6, per-cat totals, first save, failed writes, kg, units, edit, delete, backup, journal, locales and widths')
    browser.close()
