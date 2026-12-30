"""Signed APK UI tests. Intercept only the local APK origin. Supply a test double for Android."""
import zipfile, mimetypes, json, uuid, base64
from pathlib import Path
from playwright.sync_api import sync_playwright
apk=zipfile.ZipFile(Path(__file__).resolve().parents[1]/'PawDiary.apk')
base='https://appassets.androidplatform.net/assets/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':360,'height':800})
    p.set_default_timeout(4000)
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
       query:(cap,k)=>cap!==secret?'':({configured:'true',account:localStorage.account||'',legacy:'false',read:localStorage.data||'',remembered:'true',allowed:'true',exact:'false',restore:window.incoming})[k],
       write:(cap,data)=>{if(cap!==secret||window.noSpace)return false;localStorage.data=data;return true},
       schedule:(cap,data)=>{if(cap!==secret)return false; window.scheduled=JSON.parse(data);return true},
       action:(cap,k)=>{if(cap!==secret)return false;if(k==='logout')delete localStorage.account;return true}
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
    assert 'رمز جداگانه' in p.inner_text('.live')
    p.reload();login_hook()
    assert p.evaluate("loggedIn && cat.name")==label
    assert p.evaluate("scheduled.every(e=>e.title==='PawDiary'&&!e.body.includes('Example'))")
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
    for change in ["x.extra=true","x.cats[0].extra=0","x.cats[0].days[today()].foo=1","x.cats[0].days[today()].notes=Array(257).fill({type:0,unit:'',text:'a',value:1})",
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
    click('profile');click('logout');p.reload();login_hook()
    assert p.locator('[name=username]').is_visible() and not p.evaluate('loggedIn')
    assert not errors,errors
    print('PASS: native facade bootstrap, reload/logout, escaped markup, CSP, generic alerts, backup rejection, cancel, storage failure, valid restore')
    browser.close()
