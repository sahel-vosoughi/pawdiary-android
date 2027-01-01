"""Compare the two APK UIs against the same simulated Android bridge."""
import mimetypes, sys, zipfile, base64, json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PAW_CHROMIUM') or
        ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None), args=['--no-sandbox'])
    page = browser.new_page(viewport={'width':390,'height':840})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda a: a.accept())
    apk = zipfile.ZipFile(sys.argv[1])
    def serve(route):
        path = 'assets/'+route.request.url.split('/')[-1]
        if path in apk.namelist():
            route.fulfill(body=apk.read(path),content_type=mimetypes.guess_type(path)[0])
        else:
            route.abort()
    page.route('https://app.test/**', serve)
    page.add_init_script("""window.Diary={account:()=>'example',configured:()=>true,opened:()=>{},
      allowed:()=>true,exact:()=>false,read:()=>localStorage.data||'',
      write:v=>{localStorage.data=v;return true},schedule:v=>{window.eventsList=JSON.parse(v);return true}}""")
    page.goto('https://app.test/index.html')
    read = lambda: page.evaluate('validate(Diary.read())')
    page.evaluate("""()=>{
      const first={name:'Test',nick:'T',born:'2023-08-05',medical:'note',owner:'A',breed:'X',sex:1,color:'grey',fixed:false,
        photo:'',meds:['A','B','C'],hidden:[1],times:{0:'10:30'},review:'23:30',reviewOn:true,wTime:'10:00',weightOn:true,
        care:[{type:0,name:'vaccine',start:today(),next:offset(today(),21),time:'15:00'}],
        days:{},types:[{i:1,name:'custom'}],plan:{mode:'grams',dry:30,wet:40},
        feedings:[{name:'dry',time:'09:00',kind:0,id:'0123456789abcdef',g:10,alert:true}]}
      for(let i=0;i<60;i++){
       first.days[offset(today(),-i)]={weight:2.5-i/100,water:2,score:5,
       logs:[{name:'dry',slot:'0123456789abcdef',kind:0,i:0,g:10,time:'09:00'},{name:'wet',kind:5,i:1,g:15,time:'11:00'}],
       rx:[{id:0,time:'10:30',v:1,unit:'mg'},{id:1,time:'12:00',v:1,unit:'mL'},{id:0,time:'20:30',v:1,unit:'mg'}],
       notes:[{type:5,text:'groom',unit:'',value:0}]}
      }
      first.days[today()].notes.push({type:4,text:'vet',unit:'تومان',value:250000},{type:4,text:'lab',unit:'ریال',value:500000},{type:4,text:'other',unit:'kg',value:2})
      db.cats=[first,{...first,name:'Second',days:{}}];day=today();tab='home';bind();sync()
    }""")
    before = read()
    apk.close()
    apk = zipfile.ZipFile(Path(__file__).resolve().parents[1]/'PawDiary.apk')
    page.reload()
    assert read() == before
    assert page.evaluate('db.cats.length') == 2
    page.evaluate("openMonth(0,today())")
    assert page.evaluate('getActivities().length') == 245
    assert page.evaluate("getActivities().filter(v=>v.type===0).reduce((s,v)=>s+(v.cost||0),0)")==300000
    assert page.locator('.isToday .isDose').count()==2
    page.locator('.calendarTools [data-do=addCare]').click()
    page.select_option('[name=activityType]', '3')
    page.locator('button[type=submit]').click()
    current=read()
    assert current['cats'][0].pop('activities')[0]['type']==3
    assert current==before
    page.reload()
    assert page.evaluate("cat.activities.length")==1
    after=read()
    for exported in [before,after]:
        page.evaluate("data=>restoreData(data)",base64.b64encode(json.dumps(exported).encode()).decode())
        assert read()==exported
    # Render a known month with an interrupted medicine course, duplicate doses,
    # an archived medicine, a week boundary and two adjacent appointments.
    page.evaluate("""()=>{
      const at=i=>parseDate('1405/09/'+i)
      const src=cat.days[today()]
      cat.days={};cat.care=[];cat.meds=['داروی الف','داروی ب','داروی ج']
      cat.activities=[]
      for(let i=1;i<=27;i++){
        const rx=src.rx.filter(v=>v.id===0||i!==4)
        if(i%5!==0)rx.push({id:2,time:'21:00',v:1,unit:'mL'})
        cat.days[at(i)]={...src,notes:[],rx}
      }
      for(const [i,type] of [[2,1],[7,2],[8,2],[12,3],[18,0],[19,0],[25,2],[28,0],[29,0]]){
        cat.activities.push({date:at(i),type,color:type,detail:'',time:'12:00',alert:false,done:i<28})
      }
      openMonth(0,at(18))
    }""")
    def cell(i):
        key=page.evaluate("i=>parseDate('1405/09/'+i)",i)
        return page.locator('[data-do="day-'+key+'"]')
    def strip(i,slot):
        return cell(i).locator('.strip').nth(slot)
    def cls(i,slot):
        return strip(i,slot).get_attribute('class')
    assert 'joinedBefore' not in cls(1,0)
    assert 'joinedAfter' not in cls(3,1) and 'blank' in cls(4,1) and 'joinedBefore' not in cls(5,1)
    assert 'joinedAfter' not in cls(6,0) and 'joinedBefore' not in cls(7,0)
    assert 'joinedAfter' in cls(7,3) and 'joinedBefore' in cls(8,3)
    assert 'planned' in cls(28,3) and 'joinedAfter' in cls(28,3)
    assert cell(18).locator('.isDose').count()==3
    assert page.locator('.dayDetails .careItem').count()==5
    for lang in [False,True]:
        page.evaluate("lang=>{en=lang;draw()}",lang)
        for width in [320,390,440]:
            page.set_viewport_size({'width':width,'height':910})
            a,b=strip(17,0).bounding_box(),strip(18,0).bounding_box()
            assert a['y']==b['y']
            if not lang:a,b=b,a
            assert abs(a['x']+a['width']-b['x'])<0.1,(a,b)
            assert page.evaluate("q('.live').scrollWidth===q('.live').clientWidth")
        if not lang:
            page.set_viewport_size({'width':390,'height':915})
            if os.getenv("PAW_TEST_SCREENSHOTS")=="1":page.screenshot(path='../check-bars.png')
    page.select_option('[name=careFilter]','12')
    assert cell(4).locator('.isDose').count()==0 and cell(3).locator('.isDose').count()==1
    assert read()==after
    print('PASS: consecutive strips, gaps, week breaks, filters, dose grouping, RTL and LTR')
    assert not errors,errors
    browser.close()
    print('PASS: prior release to 0.6.0, two cats, 60 days, archived doses, vet totals, first save and both backup formats')
