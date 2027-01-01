"""Signed APK UI tests. Intercept only the local APK origin. Supply a test double for Android."""
import zipfile, mimetypes, json, uuid, base64
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
apk=zipfile.ZipFile(Path(__file__).resolve().parents[1]/'PawDiary.apk')
base='https://appassets.androidplatform.net/assets/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('PAW_CHROMIUM') or
        ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None), args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':360,'height':800})
    p.set_default_timeout(12000)
    errors=[];blocked=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('dialog',lambda a:a.accept())
    def serve(r):
        url=r.request.url
        path='assets/'+url.split('/')[-1]
        if url.startswith(base) and path in apk.namelist():
            r.fulfill(body=apk.read(path),content_type=mimetypes.guess_type(path)[0])
        else:
            blocked.append(url);r.abort()
    p.route('**/*',serve)
    ticket=str(uuid.uuid4())
    p.add_init_script("""(()=>{
      const secret='%s'
      window.NativeDiary={
       authenticate:(cap,u,p,s)=>{if(cap!==secret)return 'error';localStorage.account=u;return 'ok'},
       query:(cap,k)=>cap!==secret?'':({configured:'true',account:localStorage.account||'',legacy:'false',read:localStorage.data||'',remembered:'true',allowed:'true',exact:'false',recentsSupported:'true',recentsHidden:localStorage.hideRecents||'false',restore:window.incoming})[k],
       write:(cap,data)=>{if(cap!==secret||window.noSpace)return false;localStorage.data=data;return true},
       schedule:(cap,data)=>{if(cap!==secret)return false; window.scheduled=JSON.parse(data);return true},
       action:(cap,k)=>{if(cap!==secret)return false;if(k==='logout')delete localStorage.account;
        if(k==='privateRecents'||k==='visibleRecents'){if(window.noSpace)return false;localStorage.hideRecents=k==='privateRecents'?'true':'false'}
        return true}
      }
    })()"""%ticket)
    def login_hook():
        p.evaluate('ticket=>window.dispatchEvent(new MessageEvent("message",{data:ticket,source:null}))',ticket)
    def click(a):p.locator('[data-do="'+a+'"]').first.click()
    def save():p.locator('form button[type=submit]').click()
    def fill(a,v):p.fill('[name="'+a+'"]',v)
    p.goto(base+'index.html')
    login_hook()
    assert p.evaluate("""()=>['<a>unsupported</a>','<span unknown="attr">bad</span>'].every(text=>{
      try{renderMarkup(document.createElement('div'),text);return false}catch(e){return e.message.startsWith('Unsupported')}
    })""")
    fill('username','user');fill('pass',str(uuid.uuid4()));save()
    fill('owner','demo')
    label='<b data-test="fake">Example</b>'
    fill('name',label);save();save()
    assert label in p.inner_text('.live') and p.locator('[data-test=fake]').count()==0
    click('health');click('notes');fill('text',label);save()
    assert label in p.inner_text('.dayNotes') and p.locator('[data-test=fake]').count()==0
    click('profile')
    assert p.locator('.profile-hero h2').inner_text()==label
    click('profileMenu')
    assert 'رمز جداگانه' in p.inner_text('.live')
    recents=p.locator('[data-do=toggleRecents]')
    assert recents.get_attribute('aria-pressed')=='false'
    assert recents.bounding_box()['height']>=44
    click('toggleRecents')
    assert recents.get_attribute('aria-pressed')=='true' and recents.evaluate('el=>el===document.activeElement')
    p.evaluate('window.noSpace=true')
    click('toggleRecents')
    assert recents.get_attribute('aria-pressed')=='true'
    p.evaluate('window.noSpace=false')
    click('toggleRecents')
    assert recents.get_attribute('aria-pressed')=='false'
    click('profile');click('gallery');click('galleryAdd')
    p.evaluate('imageCancelled()')
    assert p.evaluate('imageRequest===null && galleryItems().length===0')
    # Generate a synthetic JPEG through the browser, representing a successful Android picker result.
    jpeg=p.evaluate("()=>{const c=document.createElement('canvas');c.width=c.height=40;\n      const ctx=c.getContext('2d');ctx.fillStyle='#7643ba';ctx.fillRect(0,0,40,40);\n      return c.toDataURL('image/jpeg').split(',')[1]}")
    click('galleryAdd');p.evaluate('saveGalleryPhoto',jpeg)
    assert p.evaluate('galleryItems().length===1 && cat.photo===""')
    click('galleryOpen0');fill('caption','<b>Indoor portrait</b>');save()
    assert p.evaluate('galleryItems()[0].caption')=='<b>Indoor portrait</b>'
    assert p.locator('.gallery-preview b').count()==0
    click('profile');click('profileMenu');click('addcat');fill('name','Other cat');save();save()
    click('profile');click('profileMenu');click('cat0');click('profile');click('photo')
    click('profileMenu');click('cat1')
    p.evaluate('savePhoto',jpeg)
    assert p.evaluate('cat.name==="Other cat" && cat.photo==="" && db.cats[0].photo.startsWith("/9j/")')
    click('profile');click('profileMenu');click('cat0')
    click('profile');click('setup');fill('chip','000123');save()
    p.locator('.cat-id summary').click()
    assert '000123' in p.inner_text('.cat-id')
    click('home');assert p.locator('.gallery-preview,.gallery-thumb,.bigphoto').count()==0
    p.reload();login_hook()
    assert p.evaluate("loggedIn && cat.name")==label
    assert p.evaluate("cat.chip==='000123' && galleryItems().length===1")
    assert p.evaluate("scheduled.some(e=>e.kind==='weight'&&e.title.includes('Example'))")
    click('profile');click('profileMenu');click('alarms');p.uncheck('[name=alertDetails]');save()
    assert p.evaluate("scheduled.every(e=>e.title==='PawDiary'&&!e.body.includes('Example'))")
    assert p.evaluate("scheduled.some(e=>e.kind==='weight'&&e.body==='یادآور وزن‌کشی')")
    click('profile');click('profileMenu');click('lang')
    assert p.locator('.pd').get_attribute('dir')=='ltr'
    click('profile');click('gallery');click('galleryOpen0')
    assert p.locator('.gallery-preview').is_visible()
    click('gallery');click('galleryAdd')
    p.evaluate('window.noSpace=true')
    p.evaluate('saveGalleryPhoto',jpeg)
    p.evaluate('window.noSpace=false')
    assert p.evaluate('galleryItems().length===1')
    assert p.evaluate("NativeDiary.query('wrong','read')")=='' and not p.evaluate("NativeDiary.write('wrong','')") 
    p.evaluate("""()=>{window.csp=[];document.addEventListener('securitypolicyviolation',e=>csp.push(e.effectiveDirective));
      let f=document.createElement('iframe');f.src='https://example.invalid/frame';document.body.appendChild(f);
      let i=document.createElement('img');i.src='https://example.invalid/pixel';document.body.appendChild(i)}""")
    p.wait_for_function("csp.includes('frame-src') && csp.includes('img-src')")
    assert not blocked
    old=p.evaluate('Diary.read()')
    def assertOld():
        assert p.evaluate('Diary.read()')==old
        assert p.evaluate('JSON.stringify(db)')==old
    for change in ["x.extra=true","x.cats[0].extra=0","x.cats[0].gallery[0].photo='bad'","x.cats[0].gallery=Array(25).fill(x.cats[0].gallery[0])","x.cats[0].days[today()].foo=1","x.cats[0].days[today()].notes=Array(257).fill({type:0,unit:'',text:'a',value:1})",
         "x.cats=Array(65).fill(x.cats[0])","x.cats[0].photo='A'.repeat(1400004)","x.cats[0].photo='broken'","x.index=-1","x.schema='unsupported'",
         "x.cats[0].days[today()].logs=Array(513).fill({})","x.cats[0].times.bad=[]","x.cats[0].feedings=[{}]","x.cats[0].born='invalid'"]:
        p.evaluate('()=>{const x=JSON.parse(Diary.read());'+change+';applyBackup(JSON.stringify(x),true)}')
        assertOld()
    for raw in ['{"schema":"paw1"', '[]', '{}', 'null']:
        p.evaluate('raw=>applyBackup(raw,true)',raw);assertOld()
    p.evaluate("applyBackup(' '.repeat(12000001),true)");assertOld()
    p.evaluate("""()=>{const x=JSON.parse(Diary.read());x.cats[0].name='Updated';window.incoming=JSON.stringify(x);window.noSpace=true;receiveBackup(false)}""");assertOld()
    p.evaluate("window.noSpace=false;window.confirm=()=>false;receiveBackup(true)");assertOld()
    p.evaluate("window.confirm=()=>true;receiveBackup(false)")
    assert p.evaluate("cat.name==='Updated'&&JSON.parse(Diary.read()).cats[0].name==='Updated'")
    assert p.evaluate('galleryItems()[0].caption')=='<b>Indoor portrait</b>'
    click('profile');click('gallery');click('galleryOpen0');click('galleryDelete')
    assert p.evaluate('galleryItems().length===0')
    click('profile');click('profileMenu');click('logout');p.reload();login_hook()
    assert p.locator('[name=username]').is_visible() and not p.evaluate('loggedIn')
    assert not errors,errors
    print('PASS: native facade bootstrap, reload/logout, escaped markup, CSP, multilingual profile, gallery and alerts, backup rejection, cancel, storage failure, valid restore')
    browser.close()
