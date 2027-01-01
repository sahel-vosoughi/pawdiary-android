import secrets
test_password=secrets.token_urlsafe(16)
from playwright.sync_api import sync_playwright
import os
from pathlib import Path
import zipfile,json,base64,mimetypes
z=zipfile.ZipFile(Path(__file__).with_name('PawDiary.apk'))
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('PAW_CHROMIUM') or
        ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None), args=['--no-sandbox'])
 page=browser.new_page(viewport={'width':390,'height':845})
 page.set_default_timeout(2200)
 errors=[]
 page.on('pageerror',lambda e: (errors.append(str(e)),print('ERR',e)))
 page.on('console',lambda msg:print(msg.text[:240]) if msg.type=='error' else None)
 page.on('dialog',lambda a:a.accept())
 def serve(route):
  filename=route.request.url.split('/')[-1]
  path='assets/'+filename
  if path in z.namelist():route.fulfill(body=z.read(path),content_type=mimetypes.guess_type(filename)[0])
  else:route.abort()
 page.route('https://app.test/**',serve)
 page.add_init_script('''let user='';
 window.Diary={
 configured:()=>!!localStorage.config,legacy:()=>!!localStorage.legacy,account:()=>user,
 authenticate:(name,pass,reg)=>{
 if(reg&&localStorage[name])return 'taken'
 if(reg){localStorage[name]=pass;localStorage.config=1;localStorage["data"+name]=localStorage.legacy||'';delete localStorage.legacy}
 if(localStorage[name]!==pass)return 'denied'
 user=name;return 'ok'
 },opened:()=>{},logout:()=>{user=''},write:v=>{localStorage["data"+user]=v;return true},read:()=>localStorage["data"+user]||'',allowed:()=>true,exact:()=>false,requestExact:()=>{},schedule:v=>{window.eventsList=JSON.parse(v);return true},request:()=>{},print:()=>{}}''')
 page.goto('https://app.test/index.html')
 def click(a):page.locator('[data-do="'+a+'"]').first.click()
 def save():page.locator('form button[type=submit]').click()
 def live():return page.locator('.live').inner_text()
 def fill(a,v):page.fill('[name="'+a+'"]',v)
 def valid():page.evaluate('validate(Diary.read())')
 def screen(s):
     if os.getenv("PAW_TEST_SCREENSHOTS")=="1":page.screenshot(path='../check-'+s+'.png')
 def auth(user='testuser',register=False):
  if register:click('signup')
  fill('username',user);fill('pass',test_password)
  if register:fill('again',test_password)
  save()
  page.locator('[name=username]').wait_for(state='detached')
 screen('auth')
 auth(register=True)
 assert 'اطلاعات روی همین گوشی' not in live()
 for a,b,v in [('1402/05/14','1402/09/25',[0,4,11]),('1402/05/14','1403/05/14',[1,0,0]),('1402/05/14','1404/06/18',[2,1,4]),('1405/06/31','1405/07/30',[0,1,0]),('1403/12/30','1404/12/29',[1,0,0])]:
  assert page.evaluate('ageParts(parseDate("'+a+'"),parseDate("'+b+'"))')==v, (a,b)
 print(live()[:200])
 screen('setup')
 fill('owner','مراقب نمونه');fill('name','گربهٔ آزمایشی');fill('born','۱۴۰۲/۰۵/۱۴');fill('firstWeight','2.1');save()
 print(live()[:100])
 assert page.evaluate('cat.born')=='2023-08-05'
 save()
 assert len(page.evaluate('eventsList'))==2
 valid()
 screen('home')
 click('meal0');page.select_option('[name=kind]','1');click('grams20');save()
 click('meal0');page.select_option('[name=kind]','2');click('grams10');fill('label','پوچ');save()
 assert '۳۰ گرم' in live()
 click('food');click('editmeal1');page.select_option('[name=kind]','3');save()
 assert 'کنسرو' in live() and 'خانگی' in live() and '۳۰ گرم' in live()
 click('planner');fill('dryG','30');fill('wetG','60');save()
 click('home')
 assert '۳۰ از ۶۰ گرم' in live()
 click('meal0');page.select_option('[name=kind]','add');fill('custom','دانهٔ کوچک');page.select_option('[name=group]','0')
 click('addType');click('grams10');screen('meal');save()
 assert '۱۰ از ۳۰ گرم' in live()
 screen('progress')
 click('food');screen('donut')
 assert '۲۵%' in live() and '۷۵%' in live()
 click('planner');click('modeKcal');fill('kcal','240');fill('dry','400');fill('wet','100');save()
 assert '۱۲۰ گرم' in live()
 click('health');click('newmed');fill('title','test');save()
 click('med');fill('amount','1');page.select_option('select[name=unit]','mg');save()
 click('alarms');page.check('[name=alertDetails]');fill('med0','15:00');save()
 assert len(page.evaluate('eventsList'))==3
 click('health');click('archive0');click('confirmRemove');assert 'بایگانی' in live()
 assert len(page.evaluate('eventsList'))==2
 click('archived');click('restore0')
 click('prevent');fill('name','vaccine');fill('next','1420/01/01');save()
 assert len(page.evaluate('eventsList'))==4
 click('health');click('notes');fill('text','test');save()
 click('health');click('bcs');page.select_option('[name=score]','5');save()
 valid()
 click('home');click('prev');assert '۳۰ از ۱۲۰ گرم' not in live()
 click('weight');fill('amount','2');save()
 click('date');click('today')
 click('stats');screen('stats')
 assert '۲٫۱' in live()
 click('profile');click('age');assert 'سن دقیق' in live()
 screen('age')
 click('profileMenu');click('logout')
 fill('username','testuser');fill('pass','incorrect');save()
 page.get_by_text('نام کاربری یا رمز درست نیست.').wait_for()
 auth('test2',True)
 assert 'اسم شما' in live()
 click('logout')
 page.reload()
 auth()
 print(live()[:300])
 assert '۳۰ از ۱۲۰ گرم' in live() and '۲٫۱' in live()
 valid()
 click('profile');click('profileMenu');click('addcat');fill('name','Second');save();save()
 assert '۳۰ از ۱۲۰ گرم' not in live()
 click('profile');click('profileMenu');click('cat0');assert '۳۰ از ۱۲۰ گرم' in live()
 valid()
 page.evaluate("""()=>{
  const image=document.createElement('canvas')
  image.width=image.height=12
  imageRequest={kind:'profile',target:cat}
  savePhoto(image.toDataURL('image/jpeg').split(',')[1])
 }""")
 valid()
 click('profile');click('profileMenu');click('clearphoto')
 for w in [320,390]:
  page.set_viewport_size({'width':w,'height':720})
  for i in [0,1]:
   click('lang')
   for k in ['home','health','newmed','health','med','home','meal0','food','planner','modeKcal','profile','stats','profile','setup','health','alarms']:
    click(k)
    overflow=page.evaluate("Array.from(document.querySelectorAll('.pd *')).filter(x=>x.scrollWidth>x.clientWidth+1&&x.clientWidth).map(x=>x.className)")
    if overflow:print('overflow',w,k,overflow)
 page.evaluate('localStorage.legacy=Diary.read();delete localStorage.config')
 page.reload();auth('migrated',True)
 valid()
 assert page.evaluate("cat.types[0].name")=='دانهٔ کوچک'
 legacy=page.evaluate("JSON.parse(Diary.read())")
 for c in legacy['cats']:
  c.pop('types',None)
  for d in c['days'].values(): d['logs']=[v for v in d['logs'] if v['kind']<5]
  if c.get('plan'): c['plan'].pop('mode',None)
 page.evaluate("d=>{localStorage.legacy=JSON.stringify(d);delete localStorage.config}",legacy)
 page.reload();auth('upgrade',True)
 valid()
 assert '۳۰ از ۱۲۰ گرم' in live()
 click('food');click('planner');click('modeGrams');fill('dryG','0');fill('wetG','100');save()
 click('home')
 assert '۳۰ از ۱۰۰ گرم' in live()
 click('meal0');page.select_option('[name=kind]','add');fill('custom','soup')
 page.select_option('[name=group]','1');click('grams20');save()
 assert '۵۰ از ۱۰۰ گرم' in live()
 valid()
 click('home')
 click('schedule');click('scheduleEdit')
 click('moreSlot');click('moreSlot')
 assert page.locator('.slot').count()==3
 rows=page.locator('.slot')
 def slot(i,k):return rows.nth(i).locator('[name="'+k+'"]')
 for i,(clock,kind,amount) in enumerate([('08:00','0','12'),('13:30','2','45'),('21:00','add','25.5')]):
  slot(i,'feedTime').fill(clock);slot(i,'feedKind').select_option(kind);slot(i,'feedG').fill(amount)
 slot(0,'feedLabel').fill('غذای نمونه')
 slot(2,'feedType').fill('خوراک مرغ');slot(2,'feedGroup').select_option('1')
 slot(2,'feedAlert').uncheck()
 screen('edit-feeds')
 save()
 assert page.evaluate('cat.feedings.length')==3
 assert page.evaluate('cat.feedings[2].kind')==6
 assert '۷۰٫۵ گرم' in live()
 valid()
 def feedingEvents():return page.evaluate("eventsList.filter(e=>e.section==='feed'&&e.cat===0)")
 events=feedingEvents()
 assert len(events)==2 and 'غذای نمونه' in events[0]['body'] and '۴۵ گرم' in events[1]['body']
 assert page.evaluate('sum(1)')==50
 assert page.evaluate("eventsList.filter(e=>e.section==='feed'&&e.cat!==0).length")==0
 screen('feeds')
 page.reload();auth('upgrade')
 assert page.evaluate('cat.feedings.length')==3
 screen('home-feeds')
 def tap(event):page.evaluate('e=>openFeeding(e.cat,e.slot,today())',event)
 tap(events[1])
 assert page.input_value('[name=kind]')=='2' and page.input_value('[name=amount]')=='45'
 assert page.input_value('[name=moment]')=='13:30'
 screen('serve')
 fill('amount','38');save()
 assert page.evaluate('sum(1)')==88
 assert feedingEvents()[1]['skip']==page.evaluate('today()')
 tap(events[1]);assert page.input_value('[name=amount]')=='38'
 fill('amount','40');save()
 assert page.evaluate('sum(1)')==90
 click('schedule');click('scheduleEdit')
 slot(0,'feedTime').fill('09:20');slot(2,'feedAlert').check()
 save()
 assert len(feedingEvents())==3 and feedingEvents()[0]['time']=='09:20'
 click('scheduleEdit')
 rows.nth(1).locator('[data-do=dropSlot]').click()
 save()
 assert len(feedingEvents())==2 and page.evaluate('sum(1)')==90
 tap(events[1]);assert page.evaluate('tab')=='schedule'
 valid()
 for w in [320,390]:
  page.set_viewport_size({'width':w,'height':750})
  for lang in range(2):
   click('lang')
   for k in ['home','food','schedule','scheduleEdit']:
    click(k)
    overflow=page.evaluate("Array.from(document.querySelectorAll('.pd *')).filter(x=>x.scrollWidth>x.clientWidth+1&&x.clientWidth).map(x=>x.className)")
    if overflow: print('feed overflow',w,k,overflow)
 click('schedule');click('scheduleEdit');click('lessSlot');click('lessSlot');save()
 assert not feedingEvents() and page.evaluate('sum(1)')==90
 print('Meal plan, portions, notifications, permissions, history, account isolation and rollover checks passed')
 click('home')
 assert page.locator('[data-do=careMonth],[data-do=vetHistory]').count()==0
 click('health')
 for med in ['داروی ب','داروی ج']:
  click('newmed');fill('title',med);save()
  click('med');fill('amount','1');page.select_option('[name=unit]','mL');save()
 screen('care-health')
 click('medColor-1')
 screen('palette')
 page.check('[name=color][value="0"]');save()
 assert page.evaluate('medicineColors()')==[1,0,2]
 click('careMonth')
 assert page.evaluate('monthDays(parseDate("1403/12/01")).length')==30
 assert page.evaluate('monthDays(parseDate("1404/12/01")).length')==29
 assert page.evaluate("new Set(getActivities().filter(v=>v.type>=11).map(eventColor)).size")==3
 page.select_option('[name=careFilter]','12')
 assert 'داروی ب' in live() and page.locator('.careItem').count()==1
 click('calendarDose'); assert page.input_value('[name=drug]')=='1'
 click('health');click('careMonth')
 page.select_option('[name=careFilter]','-1')
 click('carePrev');click('careNext');click('careToday')
 click('careSystem');assert page.evaluate('calendarGregorian');click('careSystem')
 for it in ['1','2','3']:
  click('addCare');page.select_option('[name=activityType]',it)
  fill('detail','مراقبت');save()
 valid()
 click('changeCare-2');fill('detail','مالت');save()
 click('changeCare-2');click('deleteCare')
 assert page.evaluate('cat.activities.length')==2
 click('health');click('vetHistory')
 for amount,desc in [('۳۵۰٬۰۰۰','معاینه و آزمایش خون'),('100000','ویزیت')]:
  click('addCare');fill('detail',desc);fill('visitCost',amount);save()
 assert '۴۵۰٬۰۰۰ تومان' in live(),live()
 click('addCare');fill('detail','پیگیری آزمایش');fill('visitCost','80000')
 future=page.evaluate("jal(offset(today(),3))")
 fill('activityDate',future);page.select_option('[name=activityStatus]','1')
 page.check('[name=alert]');screen('appointment');save()
 assert '۴۵۰٬۰۰۰ تومان' in live() and 'پیگیری آزمایش' in live()
 assert page.evaluate("eventsList.filter(e=>e.section==='calendar').length")==1
 screen('vet')
 click('careMonth');click('careToday')
 screen('month')
 click('careView-upcoming');assert 'پیگیری آزمایش' in live()
 click('careView-recent');assert 'کوتاهی ناخن' in live()
 click('day-'+page.evaluate('today()'))
 assert page.locator('.careItem').count()>=7
 valid()
 page.reload();auth('upgrade')
 assert page.evaluate('medicineColors()')==[1,0,2]
 assert page.evaluate('cat.activities.length')==5
 click('health');click('vetHistory');click('changeCare-4');click('deleteCare')
 assert page.evaluate("eventsList.filter(e=>e.section==='calendar').length")==0
 for w in [320,390]:
  page.set_viewport_size({'width':w,'height':750})
  for lang in range(2):
   click('lang')
   for k in ['health','vetHistory','addCare','careCancel','careMonth','careView-recent','careView-grid','addCare','careCancel','health','medColor-0']:
    click(k)
    overflow=page.evaluate("Array.from(document.querySelectorAll('.pd *')).filter(x=>x.scrollWidth>x.clientWidth+1&&x.clientWidth).map(x=>x.className)")
    assert not overflow,(w,lang,k,overflow)
    if k=='careMonth' and w==320:screen('small'+str(lang))
 valid()
 print('Calendar, medicine colors, vet costs and reminders passed')
 print('errors',errors)
 assert not errors
 print('passed')
 browser.close()
