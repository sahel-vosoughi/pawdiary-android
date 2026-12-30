'use strict'
const pad=x=>String(x).padStart(2,'0')
const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
const today=()=>iso(new Date()),atDay=s=>new Date(s+'T12:00:00')
const offset=(s,n)=>{let d=atDay(s);d.setDate(d.getDate()+n);return iso(d)}
const cal=new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'2-digit',day:'2-digit'})
function jal(s){
 if(!s)return ''
 const a=cal.formatToParts(atDay(s)),v=x=>a.find(p=>p.type===x).value
 return v('year')+'/'+v('month')+'/'+v('day')
}
function parseDate(s){
 const parts=s.trim().replace(/[۰-۹٠-٩]/g,x=>x.charCodeAt(0)%16).split(/[./-]/).map(Number)
 const [y,m,d]=parts
 if(parts.length!==3||!Number.isInteger(y)||y<1300||y>1500||m<1||m>12||d<1||d>31)return ''
 const estimate=new Date(y+621,2,21+(m-1)*30+Math.min(m-1,6)+d-1,12)
 for(let i=-3;i<=3;i++){const key=offset(iso(estimate),i);if(jal(key)===y+'/'+pad(m)+'/'+pad(d))return key}
 return ''
}
let db={schema:'paw1',cats:[],index:0,en:false,greg:false,dark:false},cat=null,day=today(),record=null,range=7,metric=0,lastDay=day,toastTimer,loadError=false
function note(msg){let el=q('#toast');el.textContent=msg;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3200)}
const fileError=()=>note(t('خواندن یا ذخیرهٔ فایل انجام نشد','File operation failed')),fileDone=()=>note(t('پشتیبان ذخیره شد','Backup saved'))
function bind(){
 pendingSlot=null
 cat=db.cats[db.index]||null;en=db.en;greg=db.greg;editing=-1;selected=0
 if(!cat){tab='setup';return}
 record=cat.days[day]||{logs:[],rx:[],weight:null,water:0,notes:[]}
 logs=record.logs;rx=record.rx;weight=record.weight;water=record.water
 extra=cat.meds;hidden=new Set(cat.hidden);review=cat.review
}
function commit(){
 if(!cat)return
 record.weight=weight;record.water=water;cat.hidden=[...hidden]
 if(weight||water||rx.length||logs.length||record.notes.length||record.score)cat.days[day]=record
 else delete cat.days[day]
}
const alarmError=()=>note(t('مجوز و تنظیمات یادآورها رو بررسی کن.','Check notification permissions and reminder settings.'))
const backupBusy=()=>note(t('در حال پردازش پشتیبان…','Processing backup…'))
const backupInvalid=()=>note(t('رمز نادرست، فایل خراب یا قالب ناسازگار است.','Wrong password, damaged file or unsupported format.'))
const photoError=()=>note(t('عکس معتبر و کوچک‌تر از ۱۶ مگابایت انتخاب کن.','Choose a valid photo under 16 MB.'))
function alarmsRebuilt(){
 note(t('یادآورهای این حساب بازسازی شد. برای حساب‌های دیگر یک بار وارد هر حساب شو.','Reminders rebuilt for this account. Open each other account to rebuild its schedule.'))
}
function refreshAlarms(){
 try{if(!Diary.schedule(JSON.stringify(events())))alarmError()}catch(e){alarmError()}
}
function persist(){
 db.en=en;db.greg=greg
 const error=t('ذخیره انجام نشد. فضای گوشی را بررسی کن.','Could not save. Check free space.')
 if(loadError||!Diary.write(JSON.stringify(db))){note(error);return false}
 if(q('#toast').textContent===error)q('#toast').hidden=true
 refreshAlarms()
 return true
}
function sync(){
 commit()
 if(!persist()){
  try{const raw=Diary.read();if(raw){db=validate(raw);tab='home';bind()}else if(raw===''){cleanState();bind()}else loadError=true}
  catch(e){loadError=true}
 }
 draw()
}
function events(){
 const out=[]
 db.cats.forEach((c,i)=>{
  const add=(time,body,section='health',date='')=>{if(time)out.push({cat:i,time,date,body,section,title:'PawDiary · '+(c.nick||c.name)})}
  out.push(...feedingEvents(c,i))
  if(c.weightOn)add(c.wTime,t('وزن امروز چقدره؟','What is today’s weight?'),'weight')
  if(c.reviewOn)add(c.review,t('امروز چه داروهایی مصرف شده؟','Review today’s medication log.'))
  c.meds.forEach((m,j)=>{if(!c.hidden.includes(j))add(c.times[j],t('بررسی نوبت دارو · ','Check medication · ')+m)})
  c.care.forEach(x=>{if(x.next)add(x.time,t('یادآوری · ','Reminder · ')+x.name,'health',x.next)})
  ;(c.activities||[]).forEach((v,j)=>{
   if(!v.done&&v.alert)out.push({cat:i,section:'calendar',time:v.time,date:v.date,title:'PawDiary · '+(c.nick||c.name),body:careLabels()[v.type]+' · '+tm(v.time),slot:'activity'+j})
  })
 })
 if(!db.showDetails)for(const e of out){
  e.title='PawDiary';e.body=t('برای دیدن یادآور، برنامه را باز کن.','Open PawDiary to check your reminder.')
 }
 return out
}
function openCare(i,section){if(db.cats[i]){db.index=i;day=today();tab=section;bind();draw()}}
function refreshDay(){if(tab==='schedule'&&q('#mealAccess'))renderMarkup(q('#mealAccess'),notificationControls(),'replace');if(lastDay!==today()){const roll=day===lastDay;lastDay=today();if(roll&&['home','health','food','stats','schedule'].includes(tab)){day=lastDay;bind();draw()}}if(tab==='alarms'&&!q('form:focus-within'))draw()}
setInterval(refreshDay,60000)
function goBack(){
 if(tab==='shopForm'){tab='shop';draw();return true}
 if(tab==='careForm'){tab=careFrom;draw();return true}
 if(['shop','careMonth','vetHistory','medColor'].includes(tab)){tab='health';draw();return true}
 if(tab==='scheduleEdit'){if(confirm(t('بدون ذخیره برگردی؟','Discard unsaved schedule changes?'))){tab='schedule';draw()}return true}if(tab==='home'||!cat)return false;tab='home';draw();return true}
const input=(label,key,val='',attrs='')=>'<label>'+label+'<input name="'+key+'" value="'+safe(val)+'" '+attrs+'></label>'
const check=(label,key,v)=>'<label class="check"><input type="checkbox" name="'+key+'" '+(v?'checked':'')+'>'+label+'</label>'
const select=(label,key,items,val=0)=>'<label>'+label+'<select name="'+key+'">'+items.map((s,i)=>'<option value="'+i+'" '+(i===val?'selected':'')+'>'+safe(s)+'</option>').join('')+'</select></label>'
const dateInput=(label,key,v,req=false)=>input(label+t(' (شمسی)',' (Solar Hijri)'),key,jal(v),'dir="ltr" maxlength="10" placeholder="1402/05/14" '+(req?'required':''))
const timeInput=(label,key,v,required=false)=>input(label,key,v,'type="time" '+(required?'required':''))
const textField=(label,key,v='',req=false)=>input(label,key,v,'maxlength="80" '+(req?'required':''))
const numberField=(label,key,v='',req=false)=>input(label,key,v,'type="number" step="0.001" min="0.001" max="9999999" inputmode="decimal" '+(req?'required':''))
const formBox=(content,back='home')=>box('<form class="stack">'+content+'<small role="alert"></small>'+save()+(back?btn(back,cancel()):'')+'</form>')
const sexList=()=>t(['نامشخص','ماده','نر'],['Unknown','Female','Male'])
const categories=()=>t(['حال عمومی','اشتها','دفع','علائم','دامپزشکی','نظافت','هزینه','موجودی غذا','موجودی دارو','درمان'],['Wellness','Appetite','Litter box','Symptoms','Vet visit','Grooming','Expense','Food stock','Medication stock','Treatment'])
const careTypes=()=>t(['واکسن','ضدانگل','مراجعه به دامپزشک','مراقبت'],['Vaccine','Deworming','Vet visit','Care'])
const catSummary=()=>[safe(cat.breed),cat.sex?sexList()[cat.sex]:'',cat.fixed?t('عقیم‌شده','Neutered'):t('عقیم‌نشده','Not neutered')].filter(Boolean).join(' · ')
const catName=()=>safe(cat.nick||cat.name)
function setup(){
 const c=tab==='setup'&&cat?cat:{}
 return box('<div class="flex">'+ic('cat',38)+'<h2>'+(c.name?t('ویرایش پروفایل','Edit profile'):t('با گربه‌ات آشنا بشیم','Meet your cat'))+'</h2></div><small>'+t('تاریخ تولد رو به شمسی وارد کن.','Enter the birth date in the Solar Hijri calendar.')+'</small>','tint')+
 formBox(textField(t('اسم شما','Your name'),'owner',c.owner||cat?.owner,true)+textField(t('اسم گربه','Cat name'),'name',c.name,true)+textField(t('اسم صمیمی','Nickname'),'nick',c.nick)+dateInput(t('تاریخ تولد','Birth date'),'born',c.born)+
 '<div class="pair">'+textField(t('نژاد','Breed'),'breed',c.breed)+textField(t('رنگ','Color'),'color',c.color)+'</div>'+select(t('جنسیت','Sex'),'sex',sexList(),c.sex)+
 check(t('عقیم شده','Neutered'),'fixed',c.fixed)+textField(t('بیماری، حساسیت یا رژیم درمانی','Conditions, allergies or veterinary diet'),'medical',c.medical)+
 (!c.name?numberField(t('وزن فعلی به کیلوگرم (اختیاری)','Current kg (optional)'),'firstWeight'):'')
 ,cat?'profile':'')+(!cat?btn('import',t('بازیابی پشتیبان','Restore backup'))+btn('logout',t('خروج','Sign out')):'')
}
function profile(){
 return box('<div class="flex">'+photo(true)+txt(safe(cat.name),[catSummary(),safe(cat.color)].filter(Boolean).join(' · '))+'</div>'+
 ageInfo()+
 txt(t('مراقب','Caregiver'),safe(cat.owner))+(cat.medical?txt(t('سابقهٔ پزشکی','Medical notes'),safe(cat.medical)):'')+
 '<div class="pair">'+btn('photo',t('انتخاب عکس','Choose photo'))+btn('setup',t('ویرایش','Edit'))+'</div>'+(cat.photo?btn('clearphoto',t('حذف عکس','Remove photo'),'note'):'')
 )+box(pair(txt(t('حساب کاربری','Account'),safe(Diary.account())),btn('logout',t('خروج','Sign out'),'action rose'))+'<small>'+(Diary.remembered?.()?t('روی این دستگاه وارد می‌مانی. برای پایان ورود ذخیره‌شده «خروج» را بزن.','You stay signed in on this device until you sign out.'):t('حفظ ورود روی این دستگاه در دسترس نیست.','Persistent sign-in is unavailable on this device.'))+'</small>')+box(h(t('گربه‌های من','My cats'))+db.cats.map((c,i)=>btn('cat'+i,(db.index===i?'✓ ':'')+safe(c.nick||c.name))).join('')+btn('addcat',ic('plus',17)+t('گربهٔ جدید','Add cat'),'solid'))+
 box(h(t('تنظیمات','Settings'))+'<div class="pair">'+btn('alarms',t('یادآورها','Reminders'))+btn('calendar',greg?t('نمایش شمسی','Show Solar Hijri'):t('نمایش میلادی','Show Gregorian'))+btn('dark',db.dark?t('تم روشن','Light theme'):t('تم تیره','Dark theme'))+btn('stats',t('گزارش و نمودار','Reports'))+'</div>')+
 box(h(t('پشتیبان محلی','Local backup'))+'<small>'+t('پشتیبان با رمز جداگانه ذخیره می‌شه. فایل‌های JSON قدیمی هم قابل بازیابی هستن.','New backups use a separate password. Older JSON backups can also be restored.')+'</small><div class="pair">'+btn('export',t('ذخیرهٔ فایل','Export file'))+btn('import',t('بازیابی','Restore'))+'</div>'+
 (Diary.snapshot?.()?'<details><summary>'+t('نسخهٔ پیش از ارتقا','Pre-upgrade copy')+'</summary><small>'+t('سوابق قبل از اولین تغییر در نسخهٔ ۰٫۶. ذخیرهٔ این کپی سوابق فعلی را تغییر نمی‌دهد.','Records before the first change in 0.6. Exporting this copy leaves your current diary intact.')+'</small>'+btn('exportSnapshot',t('ذخیرهٔ کپی قدیمی','Export older copy'))+btn('discardSnapshot',t('حذف کپی قدیمی','Discard older copy'),'note')+'</details>':''))
}
function savePhoto(base){if(cat&&/^[A-Za-z0-9+/=]+$/.test(base)){cat.photo=base;sync()}}
function alarms(){
 return box(h(t('اعلان‌های گوشی','Phone notifications'))+btn('schedule',ic('clock',18)+slotTitle())+btn('request',Diary.allowed()?t('تنظیمات اعلان اندروید','Android notification settings'):t('اجازهٔ اعلان‌ها','Allow notifications'),'solid')+
 '<small>'+t('Android ممکنه به‌خاطر صرفه‌جویی باتری اعلان رو دیرتر نشون بده. برای داروهای حساس به زمان، هشدار پشتیبان تنظیم کن.','Android may delay alerts to conserve battery. Use a backup alarm for time-critical medication.')+'</small>')+
 formBox(check(t('نمایش نام و جزئیات در اعلان‌های این حساب','Show names and details in notifications for this account'),'showDetails',db.showDetails===true)+'<small>'+t('اگر خاموش باشد، متن اعلان عمومی است.','When off, reminders use generic text.')+'</small>'+check(t('وزن‌کشی روزانه','Daily weight'),'weightOn',cat.weightOn)+timeInput(t('ساعت وزن‌کشی','Weigh-in'),'wTime',cat.wTime,true)+
 check(t('مرور داروها','Review medicines'),'reviewOn',cat.reviewOn)+timeInput(t('ساعت مرور','Review time'),'review',cat.review,true)+
 (active().length?h(t('یادآور روزانهٔ هر دارو','Daily medicine reminders'))+'<small>'+t('برای خاموش کردن، ساعت را خالی بگذار.','Leave blank to disable.')+'</small>'+active().map(i=>timeInput(medName(i),'med'+i,cat.times[i]||'')).join(''):'')
 ,'health')
}
function condition(){
 const score=record.score
 return !score?t('ارزیابی نشده','Not assessed'):score<4?t('کمبود وزن','Underweight'):score<=5?t('وزن نرمال','Ideal range'):score<8?t('اضافه وزن','Overweight'):t('چاقی','Obese')
}
function moreCare(){
 return '<div class="pair">'+btn('prevent',ic('health')+t('واکسن و ضدانگل','Preventive care'),'tile healthLink')+btn('notes',ic('paw')+t('دفتر روزانه','Journal'),'tile healthLink')+'</div>'
}
function bcs(){return formBox(h(t('امتیاز وضعیت بدنی','Body condition score'))+'<p class="sml">'+t('امتیاز ۹ درجه‌ای دامپزشک را وارد کن. برای بچه‌گربه یا در زمان بیماری، ارزیابی دامپزشک لازمه. وزن به‌تنهایی کافی نیست.','Enter the vet’s nine-point body condition score. Kittens and ill cats need veterinary assessment. Weight alone is insufficient.')+'</p>'+
 select('BCS','score',[t('نامشخص','Unknown'),...Array.from({length:9},(_,i)=>n(i+1)+'/9')],record.score||0)+'<small>WSAVA · Feline BCS / AAHA 2021</small>','health')}
function preventive(){
 return formBox(h(t('مراقبت دوره‌ای','Preventive care'))+select(t('نوع','Type'),'type',careTypes())+textField(t('نام یا توضیح','Name or details'),'name','',true)+dateInput(t('تاریخ انجام','Given on'),'start',day,true)+dateInput(t('نوبت بعد (اختیاری)','Next due (optional)'),'next','')+timeInput(t('ساعت یادآور نوبت بعد','Due day reminder'),'at','10:00',true),'health')+
 box(h(t('سوابق','History'))+(cat.care.map((c,i)=>pair(txt(careTypes()[c.type]+' · '+safe(c.name),dt(atDay(c.start))+(c.next?' ← '+dt(atDay(c.next))+' · '+tm(c.time):'')),btn('uncare'+i,t('حذف','Delete')))).join(sep)||empty()))
}
function notes(){
 return formBox(h(t('دفتر روزانه','Journal'))+select(t('موضوع','Category'),'type',categories())+textField(t('یادداشت','Note'),'text','',true)+input(t('عدد یا مبلغ (اختیاری)','Value or cost (optional)'),'value','','maxlength="20" inputmode="decimal"')+textField(t('واحد','Unit'),'unit'),'health')+
 box(h(t('یادداشت‌های روز','Day notes'))+(record.notes.map((x,i)=>pair(txt(categories()[x.type],noteName(x)),btn('unnote'+i,t('حذف','Delete')))).join(sep)||empty()),'dayNotes')+expenseSummary()
}
const noteName=x=>safe(x.text)+(x.value?' · '+n(x.value)+' '+safe(x.unit):'')
function goals(p){
 if(!p)return [null,null]
 if(p.mode==='grams')return [p.dry,p.wet]
 return [[p.dry,100-p.mix],[p.wet,p.mix]].map(([k,share])=>share&&k?Math.round(p.kcal*share/k*10)/10:0)
}
function planCard(){
 const p=cat.plan
 const data=p?'<b>'+(p.mode==='grams'?t('هدف بر حسب گرم','Gram targets'):n(p.kcal)+' kcal')+'</b>'+
 goals(p).map((g,i)=>pair(txt(food(i),p.mode==='grams'?'':safe(i?p.b:p.a)),'<b>'+grams(g)+'</b>')).join(''):'<small>'+t('هدفت رو با گرم یا کالری مشخص کن.','Set a target in grams or calories.')+'</small>'
 return box(pair(h(t('برنامهٔ روزانه','Daily portions')),btn('planner',p?t('ویرایش','Edit'):t('تنظیم','Set goals')))+data,'tint')
}
function planner(){
 const plan=cat.plan,byGrams=!plan||plan.mode==='grams'
 const p=byGrams?{}:plan
 const adult=cat.born&&ageParts(cat.born)[0]>=1
 const can=adult&&!cat.medical&&!active().length&&weight&&[4,5].includes(record.score)
 const rer=weight?70*Math.pow(weight,.75):0
 const estimate=box(h(t('برآورد انرژی','Energy estimate'))+'<small>'+t('فقط برای گربهٔ بالغ سالم با وزن مناسب و فعالیت معمول. برای بچه‌گربه، بیماری، دارو، بارداری یا شیردهی، هدف را از دامپزشک بگیر.','Only for healthy adults at ideal weight with typical activity. Ask a vet for kittens, illness, medication, pregnancy or lactation.')+'</small>'+
 (can?'<b>'+n(Math.round(rer*(cat.fixed?1.2:1.4)))+' – '+n(Math.round(rer*(cat.fixed?1.4:1.6)))+' kcal</b>':'<b>'+t('هدف دامپزشک لازم است','Vet target required')+'</b>')+
 '<small>AAHA 2021 · Box 1 · 10.5326/JAAHA-MS-7232<br>RER = 70 × kg⁰·⁷⁵</small>','tint')
 const kcal=numberField(t('هدف روزانه پس از کسر تشویقی (kcal)','Daily kcal after treats'),'kcal',p.kcal,true)+
 input(t('درصد کالری از غذای مرطوب','Wet share of calories (%)'),'mix',p.mix??50,'type="number" min="0" max="100" required')+
 textField(t('نام غذای خشک','Dry food name'),'a',p.a)+numberField(t('خشک (kcal/100 g)','Dry (kcal/100 g)'),'dry',p.dry||'')+
 textField(t('نام غذای مرطوب','Wet food name'),'b',p.b)+numberField(t('مرطوب (kcal/100 g)','Wet (kcal/100 g)'),'wet',p.wet||'')
 const amounts=goals(plan)
 const gramsFields=['dryG','wetG'].map((key,i)=>input(food(i)+t(' (گرم در روز)',' (g/day)'),key,amounts[i]??'','type="number" inputmode="decimal" step="0.001" min="0" max="99999" required')).join('')
 return formBox(h(t('برنامهٔ روزانه','Daily plan'))+'<div class="switch">'+
 btn('modeGrams',t('بر اساس گرم','Grams'),byGrams?'solid':'action')+btn('modeKcal',t('بر اساس کالری','Calories'),byGrams?'action':'solid')+'</div>'+
 '<fieldset id="gramsFields" '+(byGrams?'':'disabled hidden')+'><small>'+t('مقدار روزانهٔ هر غذا رو وارد کن. برای غذایی که نمی‌خوره صفر بذار. برای بچه‌گربه یا در طول درمان، هدف رو از دامپزشک بگیر.','Enter daily targets. Use zero for a food you do not feed. Consult a vet for kittens or during treatment.')+'</small>'+gramsFields+'</fieldset>'+
 '<fieldset id="kcalFields" '+(byGrams?'disabled hidden':'')+'>'+kcal+'<small>'+t('با تغییر محصول، اطلاعات کالری رو به‌روز کن.','Update the calorie values when you change products.')+'</small></fieldset>'+
 '<div class="tint result" aria-live="polite"></div>','food')+
 '<div id="energy" '+(byGrams?'hidden':'')+'>'+estimate+'</div>'+
 (plan?btn('clearplan',t('حذف برنامه','Clear plan')):'')
}
function readPlan(f){
 const value=k=>+f.get(k)
 if(f.has('dryG'))return {mode:'grams',dry:value('dryG'),wet:value('wetG')}
 return {mode:'kcal',kcal:value('kcal'),mix:value('mix'),dry:value('dry'),wet:value('wet'),a:f.get('a').trim(),b:f.get('b').trim()}
}
function validPlan(p){
 return p.mode==='grams'?p.dry+p.wet>0:p.kcal>0&&(p.mix===100||p.dry>0)&&(p.mix===0||p.wet>0)
}
function previewPlan(){
 const result=q('.result')
 if(!result)return
 const p=readPlan(new FormData(q('form')))
 result.hidden=!validPlan(p)
 renderMarkup(result,goals(p).map((g,i)=>pair(food(i),'<b>'+grams(g)+'</b>')).join(''))
}
function changeMode(gramsMode){
 for(const [id,on] of [['gramsFields',gramsMode],['kcalFields',!gramsMode]]){
  const field=q('#'+id);field.hidden=field.disabled=!on
 }
 q('#energy').hidden=gramsMode
 q('[data-do=modeGrams]').className=gramsMode?'solid':'action'
 q('[data-do=modeKcal]').className=gramsMode?'action':'solid'
 previewPlan()
}
root.addEventListener('input',()=>{if(tab==='planner')previewPlan()})
const metrics=()=>t(['وزن (کیلوگرم)','خشک (گرم)','مرطوب (گرم)','تعداد نوبت‌های دارو','آب خوردن','یادداشت‌ها'],['Weight (kg)','Dry (g)','Wet (g)','Doses logged','Drinking','Notes'])
function seriesValue(d,m){
 if(!d)return null
 if(m===0)return d.weight
 if(m===1||m===2)return d.logs.length?d.logs.filter(v=>v.i===m-1).reduce((a,v)=>a+v.g,0):null
 if(m===3)return d.rx.length||null
 if(m===4)return d.water||null
 return d.notes.length||null
}
function stats(){
 const keys=Array.from({length:range},(_,i)=>offset(day,i-range+1))
 const values=keys.map(k=>seriesValue(cat.days[k],metric)),peak=Math.max(.001,...values)
 const bars=values.map((v,i)=>'<div class="bar">'+(range===7&&v!==null?n(Math.round(v*100)/100):'')+'<div style="height:'+(v?Math.round(v/peak*99):0)+'px"></div>'+(range===7?tm(jal(keys[i]).slice(-2)):'')+'</div>').join('')
 const list=keys.reverse().filter(k=>cat.days[k]).map(k=>{
  const d=cat.days[k]
  return box(h(dt(atDay(k)))+[0,1,2,3,4].map(i=>{let v=seriesValue(d,i);return v===null?'':pair(metrics()[i],'<b>'+(i===4?waterLabel()[v]:n(v))+'</b>')}).join('')+
  d.logs.map(m=>'<small>'+tm(m.time)+' · '+mealLabel(m)+' · '+grams(m.g)+'</small>').join('')+
  d.rx.map(r=>'<small>'+medName(r.id)+' · '+doseText(r)+'</small>').join('')+
  d.notes.map(x=>'<small>'+categories()[x.type]+' · '+noteName(x)+'</small>').join(''))
 }).join('')
 return box(h(t('گزارش','Report')+' · '+catName())+select(t('نمودار','Chart'),'metric',metrics(),metric)+
 '<div class="pair">'+[7,30].map(v=>btn('range'+v,n(v)+t(' روز',' days'),v===range?'solid':'action')).join('')+'</div><small>'+dt(atDay(keys.at(-1)))+' — '+dt(atDay(day))+'</small><b>'+metrics()[metric]+'</b>'+
 '<div class="bars">'+bars+'</div><small>'+t('از چپ به راست · روز بدون ثبت، ستون ندارد.','Oldest to newest · days without records have no bar.')+(metric===4?t(' ۱ کم، ۲ معمول، ۳ زیاد',' 1 low, 2 usual, 3 high'):'')+'</small>'+
 btn('print',t('چاپ / ذخیره به PDF','Print / Save PDF'),'solid'))+foodDonut(keys.flatMap(k=>cat.days[k]?.logs||[]),n(range)+t(' روز',' days'))+(list||box(empty()))
}
function calendar(){
 return formBox(h(t('انتخاب روز','Choose day'))+dateInput(t('تاریخ','Date'),'day',day,true)+btn('today',t('امروز','Today')))
}
function draw(){
 if(!loggedIn){authScreen();return}
 ageOpen=false
 if(!cat)tab='setup'
 phone.dir=document.documentElement.dir=en?'ltr':'rtl'
 phone.lang=document.documentElement.lang=en?'en':'fa'
 phone.classList.toggle('dark',db.dark)
 renderMarkup(q('.top'),'<div class="brand flex">'+ic('cat',30)+'<span><strong>Paw</strong>Diary</span></div><div class="flex">'+(cat?btn('stats',t('نمودارها','Charts'),'note'):'')+btn('lang',t('EN','فا'),'')+'</div>')
 const dates=['home','food','quick','health','stats','notes','weight','med','meal0','meal1','water','bcs']
 renderMarkup(q('.daybar'),cat&&dates.includes(tab)?pair(btn('prev',en?'‹':'›','action','aria-label="'+t('روز قبل','Previous day')+'"'),btn('date',(day===today()?t('امروز · ','Today · '):'')+dt(atDay(day)),'note')+btn('next',en?'›':'‹','action','aria-label="'+t('روز بعد','Next day')+'"')):'')
 const pages={shop,shopForm,careMonth,careForm,vetHistory,medColor,schedule,scheduleEdit,setup,addcat:setup,home,food:foodpage,health,profile,stats,alarms,notes,prevent:preventive,bcs,planner,date:calendar}
 const content=(pages[tab]||edit)()
 renderMarkup(q('.live'),content)
 if(tab==='scheduleEdit')updateFeedingTotals()
 if(tab==='planner')previewPlan()
 q('.live').scrollTop=0
 q('.tabs').style.display=cat?'flex':'none'
 renderMarkup(q('.tabs'),['home','food','quick','health','profile'].map((a,i)=>{
 const label=t(['خانه','تغذیه','ثبت سریع','سلامت','پروفایل'],['Home','Food','Quick log','Health','Profile'])[i]
 return btn(a,(i===4?(cat?.photo?photo():ic('cat')):ic(['home','food','plus','health'][i],i===2?27:22))+(i===2?'':label),i===2?'mainadd':'','aria-label="'+label+'" '+((a===tab||(a==='health'&&['shop','shopForm','careMonth','careForm','vetHistory','medColor'].includes(tab)))?'aria-current="page"':''))
 }).join(''))
 if(cat?.photo)root.querySelectorAll('.photo').forEach(p=>p.style.backgroundImage='url(data:image/jpeg;base64,'+cat.photo+')')
 else if(q('.bigphoto'))renderMarkup(q('.bigphoto'),ic('cat',54),'replace')
}
root.addEventListener('input',e=>{
 if(e.target.name==='born'||e.target.placeholder==='1402/05/14')e.target.value=e.target.value.replace(/[۰-۹٠-٩]/g,x=>x.charCodeAt(0)%16)
})
root.addEventListener('change',e=>{if(e.target.name==='metric'){metric=+e.target.value;draw()}})
function handleAction(a,target){
 if(!loggedIn){
  if(!busy){
   if(a==='lang')en=!en
   if(a==='signup'||a==='login')register=a==='signup'
   authScreen()
  }
  return true
 }
 if(shopAction(a))return true
 if(careAction(a))return true
 if(scheduleAction(a,target))return true
 if(a==='logout'){logout();return true}
 if(a==='age'){
  ageOpen=!ageOpen
  const scroll=q('.live').scrollTop
  renderMarkup(q('.live'),profile())
  if(cat.photo)q('.bigphoto').style.backgroundImage='url(data:image/jpeg;base64,'+cat.photo+')'
  else renderMarkup(q('.bigphoto'),ic('cat',54),'replace')
  q('.live').scrollTop=scroll;return true
 }
 if(a==='modeGrams'||a==='modeKcal'){changeMode(a==='modeGrams');return true}
 if(a==='addType'){saveType();return true}
 if(a==='photo'){Diary.photo();return true}
 if(a==='clearphoto'){cat.photo=''}
 else if(a==='export'){
  try{validate(Diary.read(),true);Diary.exportData()}
  catch(e){note(t('این پرونده با محدودیت‌های پشتیبان سازگار نیست. اطلاعات برنامه را پاک نکن.','This diary exceeds backup limits or has invalid data. Keep the installation intact.'))}
  return true
 }
 else if(a==='exportSnapshot'){Diary.exportSnapshot();return true}
 else if(a==='discardSnapshot'){
  if(confirm(t('کپی پیش از ارتقا برای همیشه حذف بشه؟ سوابق فعلی باقی می‌مونن.','Permanently discard only the old copy? Your current records will remain.'))){
   if(Diary.discardSnapshot())draw();else fileError()
  }
  return true
 }
 else if(a==='import'){Diary.importData();return true}
 else if(a==='request'){Diary.request();return true}
 else if(a==='print'){Diary.print();return true}
 else if(a==='dark')db.dark=!db.dark
 else if(/^cat\d+$/.test(a)){db.index=+a.slice(3);tab='home';day=today();bind()}
 else if(['today','prev','next'].includes(a)){
  if(a==='next'&&day>=today()){note(t('این آخرین روزه','Already at today'));return true}
  day=a==='today'?today():offset(day,a==='prev'?-1:1)
  if(!['home','health','food','stats','notes'].includes(tab))tab='home'
  bind()
 }else if(a.startsWith('range'))range=+a.slice(5)
 else if(a==='clearplan'){cat.plan=null;tab='food'}
 else if(/^(undodose|unnote|uncare)\d+$/.test(a)){
  if(!confirm(t('این ثبت حذف بشه؟','Delete this entry?')))return true
  const [,key,i]=a.match(/([a-z]+)(\d+)/)
  ;({undodose:rx,unnote:record.notes,uncare:cat.care})[key].splice(+i,1)
 }else return false
 sync();return true
}
function handleForm(f){
 if(tab==='shopForm'){savePurchase(f);return true}
 if(tab==='notes'){saveJournal(f);return true}
 if(tab==='careForm'){storeCare(f);return true}
 if(tab==='medColor'){saveMedColor(f);return true}
 if(tab==='scheduleEdit'){saveSchedule();return true}
 const get=k=>String(f.get(k)||'').trim(),warn=()=>{note(t('لطفاً نام، تاریخ و مقدارها را بررسی کن. تاریخ باید شمسی و معتبر باشه.','Check names, values and valid Solar Hijri dates.'));return true}
 if(tab==='setup'||tab==='addcat'){
  const born=parseDate(get('born'))
  if(!get('name')||!get('owner')||(get('born')&&(!born||born>today())))return warn()
  const profile={born,sex:+get('sex'),fixed:f.has('fixed')}
  for(const k of ['name','owner','nick','medical','color','breed'])profile[k]=get(k)
  if(!cat||tab==='addcat'){
   db.index=db.cats.length
   db.cats.push({...profile,meds:[],hidden:[],days:{},care:[],times:{},review:'23:30',wTime:'10:00',reviewOn:true,weightOn:true,photo:''})
   day=today();bind();weight=+get('firstWeight')||null
   tab='alarms'
  }else{Object.assign(cat,profile);tab='profile'}
 }else if(tab==='alarms'){
  db.showDetails=f.has('showDetails')
  cat.weightOn=f.has('weightOn');cat.reviewOn=f.has('reviewOn');cat.wTime=get('wTime');cat.review=review=get('review')
  active().forEach(i=>cat.times[i]=get('med'+i));tab='home'
  if((cat.reviewOn||cat.weightOn||active().some(i=>cat.times[i]))&&!Diary.allowed())Diary.request()
 }else if(tab==='date'){
  const key=parseDate(get('day'));if(!key||key>today())return warn()
  day=key;bind();tab='home'
 }else if(tab==='bcs'){record.score=+get('score');tab='health'}
 else if(tab==='prevent'){
  const start=parseDate(get('start')),next=parseDate(get('next'))
  if(!get('name')||!start||start>today()||(get('next')&&(!next||next<=start)))return warn()
  cat.care.push({name:get('name'),start,next,type:+get('type'),time:get('at')})
  if(next&&!Diary.allowed())Diary.request()
 }else if(tab==='planner'){
  const p=readPlan(f)
  if(!validPlan(p)){note(p.mode==='grams'?t('حداقل یک هدف مثبت وارد کن.','Enter at least one positive goal.'):t('کالری هر غذای مصرفی لازمه.','Enter energy for every food used.'));return true}
  cat.plan=p;tab='food'
 }else return false
 sync();return true
}
function importShape(x){
 const check=v=>{if(!v)throw Error('invalid backup')}
 const fields=(v,allowed)=>{
  const keys=allowed.split(' ')
  check(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k)))
 }
 const list=(a,max,keys)=>{
  if(a===undefined)return
  check(Array.isArray(a)&&a.length<=max)
  if(keys)for(const v of a)fields(v,keys)
 }
 fields(x,'schema cats index en dark greg showDetails')
 for(const k of ['en','dark','greg','showDetails'])check(x[k]===undefined||typeof x[k]==='boolean')
 list(x.cats,64)
 let count=0
 for(const c of x.cats){
  fields(c,'born sex fixed name owner nick medical color breed meds hidden days care times review wTime reviewOn weightOn photo plan types feedings purchases activities medColors')
  for(const k of ['fixed','reviewOn','weightOn'])check(typeof c[k]==='boolean')
  check(typeof c.born==='string'&&c.name.trim()&&c.owner.trim()&&c.photo.length<=1400000)
  if(c.photo)check(c.photo.length%4===0&&/^[/]9j[/][A-Za-z0-9+/]*={0,2}$/.test(c.photo))
  list(c.meds,512);list(c.hidden,512);list(c.medColors,512)
  check(c.times&&typeof c.times==='object'&&!Array.isArray(c.times)&&Object.keys(c.times).every(k=>/^(0|[1-9][0-9]{0,2})$/.test(k)&&+k<c.meds.length))
  check(Array.isArray(c.care))
  for(const z of c.care)check(typeof z.next==='string')
  if(c.plan!=null){
   fields(c.plan,'mode dry wet kcal mix a b')
   check([undefined,'kcal','grams'].includes(c.plan.mode))
  }
  list(c.types,512,'name i')
  list(c.feedings,96,'id kind name g time alert')
  list(c.purchases,20000,'date name quantity unit cost')
  list(c.activities,20000,'date type time color done alert detail cost')
  list(c.care,10000,'name type start next time')
  check(Object.keys(c.days).length<=30000)
  for(const d of Object.values(c.days)){
   fields(d,'weight water logs rx notes score')
   list(d.logs,512,'slot kind i name g time')
   list(d.rx,512,'id unit v time')
   list(d.notes,256,'type text value unit')
   check(d.weight==null||typeof d.weight==='number')
   check(d.score===undefined||Number.isInteger(d.score))
   count+=d.logs.length+d.rx.length+d.notes.length
   check(count<=100000)
  }
 }
}
function validate(raw,importing=false){
 if(typeof raw!=='string'||(importing&&(raw.length>12000000||new TextEncoder().encode(raw).length>12000000)))throw Error('size')
 const x=JSON.parse(raw)
 if(importing)importShape(x)
 const ok=v=>{if(!v)throw Error('format')}
 const number=a=>typeof a==='number'&&Number.isFinite(a)&&a>=0&&(!importing||a<=999999999999)
 const idx=(k,len)=>Number.isInteger(k)&&k>=0&&k<len
 const str=s=>typeof s==='string'&&s.length<500
 const time=s=>typeof s==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(s)
 const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&iso(atDay(s))===s
 ok(x.schema==='paw1'&&Array.isArray(x.cats)&&(idx(x.index,x.cats.length)||(!x.cats.length&&x.index===0)))
 for(const c of x.cats){
  ok([c.name,c.owner,c.breed,c.medical,c.color,c.nick].every(str)&&(!c.born||date(c.born))&&idx(c.sex,3))
  ok(typeof c.photo==='string'&&/^[A-Za-z0-9+/=]*$/.test(c.photo))
  ok(Array.isArray(c.meds)&&c.meds.every(str)&&Array.isArray(c.hidden)&&c.hidden.every(i=>idx(i,c.meds.length)))
  ok(time(c.wTime)&&time(c.review)&&Object.values(c.times).every(s=>s===''||time(s)))
  if(c.plan){let p=c.plan;ok(number(p.dry)&&number(p.wet)&&(p.mode==='grams'||(number(p.mix)&&p.mix<=100&&number(p.kcal)&&str(p.a)&&str(p.b)))&&validPlan(p))}
  if(c.types!==undefined)ok(Array.isArray(c.types)&&c.types.every(k=>str(k.name)&&idx(k.i,2)))
  const slotIdOK=id=>typeof id==='string'&&/^[0-9a-f]{16}$/.test(id)
  if(c.feedings!==undefined){
   ok(Array.isArray(c.feedings)&&new Set(c.feedings.map(v=>v.id)).size===c.feedings.length)
   for(const v of c.feedings)ok(slotIdOK(v.id)&&idx(v.kind,5+(c.types||[]).length)&&str(v.name)&&number(v.g)&&v.g>0&&v.g<=3000&&time(v.time)&&typeof v.alert==='boolean')
  }
  if(c.purchases!==undefined){
   ok(Array.isArray(c.purchases))
   for(const p of c.purchases)ok(str(p.name)&&p.name.trim()&&p.name.length<=100&&date(p.date)&&idx(p.unit,5)&&number(p.quantity)&&p.quantity>0&&p.quantity<=9999999&&(!countUnit(p.unit)||Number.isInteger(p.quantity))&&Number.isSafeInteger(p.cost)&&p.cost>=0&&p.cost<=999999999999)
  }
  if(c.activities!==undefined){
   ok(Array.isArray(c.activities))
   for(const v of c.activities)ok(idx(v.type,11)&&idx(v.color,11)&&date(v.date)&&time(v.time)&&str(v.detail)&&typeof v.done==='boolean'&&typeof v.alert==='boolean'&&(v.cost==null||(v.type===0&&Number.isSafeInteger(v.cost)&&v.cost>=0&&v.cost<=999999999999)))
  }
  if(c.medColors!==undefined)ok(Array.isArray(c.medColors)&&c.medColors.length<=c.meds.length&&new Set(c.medColors).size===c.medColors.length&&c.medColors.every(v=>idx(v,Math.max(12,c.meds.length))))
  for(const z of c.care)ok(idx(z.type,4)&&str(z.name)&&date(z.start)&&(!z.next||date(z.next))&&time(z.time))
  ok(c.days&&typeof c.days==='object'&&!Array.isArray(c.days))
  for(const [key,d] of Object.entries(c.days)){
   ok(date(key)&&idx(d.water,4)&&(!d.weight||number(d.weight))&&(!d.score||idx(d.score,10)))
   ok(Array.isArray(d.logs)&&Array.isArray(d.rx)&&Array.isArray(d.notes))
   for(const v of d.logs)ok((v.slot===undefined||slotIdOK(v.slot))&&idx(v.kind,5+(c.types||[]).length)&&idx(v.i,2)&&v.i===(v.kind<5?(v.kind?1:0):c.types[v.kind-5].i)&&str(v.name)&&number(v.g)&&time(v.time))
   for(const v of d.rx)ok(idx(v.id,c.meds.length)&&str(v.unit)&&number(v.v)&&time(v.time))
   for(const v of d.notes)ok(idx(v.type,10)&&str(v.text)&&str(v.unit)&&number(v.value))
  }
 }
 return x
}
function receiveBackup(legacy){
 if(loggedIn)applyBackup(Diary.restore(),legacy)
}
// Legacy bridge fixture for the earlier APK comparison tests.
function restoreData(data){
 if(!loggedIn)return
 try{
  if(typeof data!=='string'||data.length>16000000)throw Error('size')
  applyBackup(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(data),x=>x.charCodeAt(0))),true)
 }catch(e){backupInvalid()}
}
function applyBackup(raw,legacy){
 if(!loggedIn)return
 let restored,prepared
 try{
  restored=validate(raw,true)
  if(!restored.cats.length)throw Error('empty')
  prepared=JSON.stringify(restored)
 }catch(e){backupInvalid();return}
 const warning=legacy?t('این فایل JSON قدیمی رمزگذاری نشده. فقط فایل مورد اعتماد خودت را بازیابی کن. ','This legacy JSON file is unencrypted. Only use a trusted backup. '):''
 if(!confirm(warning+n(restored.cats.length)+t(' گربه در پشتیبان است. همهٔ سوابق فعلی این حساب جایگزین شوند؟',' cats in backup. Replace all records in this account?')))return
 // Only publish the new model after successful durable storage. Never schedule before that point.
 try{if(!Diary.write(prepared))throw Error('storage')}catch(e){fileError();return}
 db=restored;loadError=false;day=today();tab='home';bind();draw()
 note(t('پشتیبان بازیابی شد','Backup restored'));refreshAlarms()
}
let loggedIn=false,register=false,busy=false,ageOpen=false
function authScreen(){
 phone.dir=document.documentElement.dir=en?'ltr':'rtl'
 phone.lang=document.documentElement.lang=en?'en':'fa'
 phone.classList.remove('dark')
 q('.daybar').replaceChildren();q('.tabs').replaceChildren();q('.tabs').style.display='none'
 renderMarkup(q('.top'),pair('<div class="brand flex">'+ic('cat',30)+'<span><strong>Paw</strong>Diary</span></div>',btn('lang',t('EN','فا'),'')))
 const submit=register?t('ساخت حساب','Create account'):t('ورود','Sign in')
 const passField=(label,key)=>input(label,key,'','type="password" minlength="8" maxlength="128" required autocomplete="'+(register?'new-password':'current-password')+'"')
 renderMarkup(q('.live'),'<div class="gate stack"><div class="welcome tile">'+ic('paw',68)+'<small>PawDiary</small><h2>'+
 (register?t('خوش اومدی!','Welcome!'):t('خوش برگشتی!','Welcome back!'))+'</h2></div>'+
 box('<div class="switch">'+btn('login',t('ورود','Sign in'),register?'action':'solid')+btn('signup',t('ثبت‌نام','Sign up'),register?'solid':'action')+'</div>'+
 '<form class="stack">'+input(t('نام کاربری','Username'),'username','','required minlength="3" maxlength="48" autocomplete="username" autocapitalize="none" spellcheck="false"')+
 passField(t('رمز عبور','Password'),'pass')+
 (register?passField(t('تکرار رمز عبور','Confirm password'),'again')+'<small>'+t('نام کاربری حداقل ۳ و رمز حداقل ۸ کاراکتر. بازیابی رمز در این نسخه امکان‌پذیر نیست.','Use 3+ characters for your username and 8+ for your password. Password reset is unavailable.')+'</small>':'')+
 (register&&Diary.legacy()?'<div class="alert tile">'+t('پرونده‌های قبلی با ساخت اولین حساب به آن منتقل می‌شن.','Your existing records will move into the first account you create.')+'</div>':'')+
 '<small role="alert"></small><button class="solid" type="submit">'+submit+'</button></form>')+'</div>')
 q('.live').scrollTop=0
}
function authSubmit(f){
 if(busy)return
 let pass=f.get('pass')
 const name=f.get('username').trim(),warn=q('[role=alert]')
 if(register&&pass!==f.get('again')){warn.textContent=t('رمزها یکسان نیستند.','Passwords do not match.');return}
 if(name.length<3||pass.length<8){warn.textContent=t('نام کاربری یا رمز کوتاهه.','Username or password is too short.');return}
 busy=true
 q('button[type=submit]').disabled=true
 warn.textContent=t('لطفاً صبر کن…','Please wait…')
 setTimeout(()=>{
  let result='error'
  try{result=Diary.authenticate(name,pass,register)}catch(e){}
  finally{
   pass='';f.delete('pass');f.delete('again')
   for(const input of root.querySelectorAll('input[type=password]'))input.value=''
  }
  busy=false
  if(result==='ok'){startSession();return}
  q('button[type=submit]').disabled=false
  warn.textContent=({taken:t('این نام کاربری قبلاً ثبت شده.','Username already taken.'),wait:n(Diary.wait?.()||30)+t(' ثانیه صبر کن و دوباره وارد شو.',' seconds until you can try again.'),denied:t('نام کاربری یا رمز درست نیست.','Incorrect username or password.')})[result]||t('ورود انجام نشد. دوباره امتحان کن.','Could not sign in. Try again.')
 },40)
}
function cleanState(){
 pendingSlot=null
 db={schema:'paw1',cats:[],index:0,en,greg:false,dark:false}
 cat=null;record=null;logs=[];rx=[];weight=null;water=0;extra=[];hidden=new Set();tab='home';day=today();lastDay=day
 ageOpen=false;loadError=false;range=7;metric=0;selected=0;editing=-1;archiving=-1
}
function startSession(){
 cleanState();loggedIn=true
 try{
  const raw=Diary.read()
  if(typeof raw!=='string')throw Error('locked')
  if(raw)db=validate(raw)
  bind();draw()
  if(cat)refreshAlarms()
  Diary.opened()
 }catch(error){
  loadError=true
  renderMarkup(q('.live'),box(h('PawDiary')+t('اطلاعات خوانده نشد. یک کپی بگیر یا نسخهٔ سالم رو بازیابی کن.','Cannot read data. Export a copy or restore a good backup.')+btn('export','Export')+btn('import','Restore')+btn('logout',t('خروج','Sign out'))))
 }
}
function logout(){
 const cleared=Diary.logout();cleanState();loggedIn=false;register=false;authScreen()
 if(cleared===false)note(t('حذف ورود ذخیره‌شده تأیید نشد.','Could not confirm removal of saved sign-in.'))
}
function ageParts(birth,asOf=today()){
 const [y,m,d]=jal(birth).split('/').map(Number),[cy,cm]=jal(asOf).split('/').map(Number)
 function anniversary(k){
  const pos=m-1+k
  const head=(y+Math.floor(pos/12))+'/'+(pos%12+1)+'/'
  for(let i=d;i>0;i--){const a=parseDate(head+i);if(a)return a}
  return birth
 }
 let months=Math.max(0,(cy-y)*12+cm-m)
 let anchor=anniversary(months)
 if(anchor>asOf&&months>0)anchor=anniversary(--months)
 const days=Math.max(0,Math.round((Date.parse(asOf)-Date.parse(anchor))/86400000))
 return [Math.floor(months/12),months%12,days]
}
function ageLabel(parts,full){
 const units=t(['سال','ماه','روز'],['year','month','day'])
 return parts.map((v,i)=>n(v)+' '+units[i]+(en&&v!==1?'s':'')).slice(parts[0]?0:1,full?3:parts[0]?1:3).join(t(' و ', ', '))
}
function ageInfo(){
 if(!cat.born)return ''
 const a=ageParts(cat.born)
 return pair(t('تولد','Born'),'<b>'+dt(atDay(cat.born))+'</b>')+
 '<button type="button" class="age-toggle" data-do="age" aria-expanded="'+ageOpen+'"><b>'+t('سن','Age')+'</b><span>'+ageLabel(a,false)+' '+(ageOpen?'▴':'▾')+'</span></button>'+
 (ageOpen?'<div class="exact">'+t('سن دقیق','Exact age')+' · '+ageLabel(a,true)+'<small>'+n(Math.round((Date.parse(today())-Date.parse(cat.born))/86400000))+t(' روز از تولد',' days since birth')+'</small></div>':'')
}
function openApp(){
 register=!Diary.configured()
 if(Diary.account())startSession();else authScreen()
}
if(window.NativeDiary){
 // Android targets only the APK's top-level HTTPS origin. No global capability or private data in URLs.
 const initialize=e=>{
  if(window!==window.top||location.href!=='https://appassets.androidplatform.net/assets/index.html'||e.source!=null&&e.source!==window||typeof e.data!=='string'||!/^[a-f0-9-]{36}$/.test(e.data))return
  window.removeEventListener('message',initialize)
  const cap=e.data,peer=window.NativeDiary,query=k=>peer.query(cap,k)
  const api={
   authenticate:(u,p,r)=>peer.authenticate(cap,u,p,r),
   write:data=>peer.write(cap,data),
   schedule:data=>peer.schedule(cap,data)
  }
  for(const name of ['configured','legacy','exact','allowed','remembered','snapshot'])api[name]=()=>query(name)==='true'
  for(const name of ['read','account','wait','restore'])api[name]=()=>query(name)
  for(const name of ['opened','logout','request','requestExact','photo','exportData','exportSnapshot','discardSnapshot','importData','print'])api[name]=()=>peer.action(cap,name,en)
  Object.defineProperty(window,'Diary',{value:Object.freeze(api)})
  openApp()
 }
 window.addEventListener('message',initialize)
}else if(window.Diary)openApp()
