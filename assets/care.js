'use strict'
// A separate cursor keeps calendar navigation independent of meal and dose dates.
let careDay='',calendarGregorian=false,careEditing=-1,careFilter=-1,careView='grid'
const careLabels=()=>t(
 ['دامپزشکی','کوتاهی ناخن','شانه کردن مو','مالت','واکسن','ضدانگل','مسواک','تمیز کردن گوش','حمام','نظافت','سایر'],
 ['Vet visit','Nail trim','Brushing','Malt paste','Vaccine','Deworming','Tooth brushing','Ear cleaning','Bath','Grooming','Other'])
const carePalette=['#8854cf','#eb6490','#15977f','#d7811d','#377ddc','#d55545','#518797','#93663a','#6471ce','#ba57aa','#707589']
let careFrom='careMonth',medicineId=0
// Medicine colors have their own palette, reserved even when a medicine is archived.
const medPalette=['#cc3184','#1489c9','#679c1e','#7c42e5','#e95820','#099baf','#c5a00a','#973449','#535bbc','#427d4e','#9934c8','#80543d']
const medicineHue=i=>medPalette[i]||'hsl('+((i*137.508)%360).toFixed(2)+' 72% 45%)'
function medicineColors(){
 const ids=[...(cat.medColors||[])],taken=new Set(ids)
 for(let i=0;ids.length<cat.meds.length;i++)if(!taken.has(i))ids.push(i)
 return ids
}
const medColorButton=i=>btn('medColor-'+i,dot({done:true,color:11+medicineColors()[i]}),'medHue','aria-label="'+t('تغییر رنگ ','Change color for ')+medName(i)+'"')
function medColor(){
 const ids=medicineColors(),current=ids[medicineId]
 const items=Array.from({length:Math.max(12,ids.length)},(_,i)=>{
  const occupied=ids.includes(i)&&i!==current
  return '<label style="--tone:'+medicineHue(i)+'"><input type="radio" name="color" value="'+i+'" aria-label="'+t('رنگ ','Color ')+n(i+1)+'" '+(current===i?'checked':'')+'><span></span>'+(occupied?'<small>'+medName(ids.indexOf(i))+'</small>':'')+'</label>'
 }).join('')
 return formBox(h(t('رنگ در تقویم','Calendar color'))+'<b>'+medName(medicineId)+'</b><div class="carePalette">'+items+'</div><small>'+t('اگر رنگ داروی دیگه‌ای رو انتخاب کنی، رنگ اون دو دارو جابه‌جا می‌شه.','Choosing another medicine’s color swaps the two colors.')+'</small>','health')
}
function saveMedColor(f){
 const ids=medicineColors(),value=+f.get('color'),existing=ids.indexOf(value),old=cat.medColors
 if(existing!==-1)ids[existing]=ids[medicineId]
 ids[medicineId]=value;cat.medColors=ids
 if(!persist()){cat.medColors=old;return}
 tab='health';draw()
}
const eventLabel=v=>v.type>=11?cat.meds[v.type-11]:careLabels()[v.type]
const eventColor=v=>v.color>=11?medicineHue(v.color-11):carePalette[v.color]
const vetTitle=()=>t('دامپزشکی','Vet visits')
const money=v=>n(v)+t(' تومان',' toman')
function legacyCost(v){
 if(!v.value)return null
 const u=v.unit.trim().toLowerCase().replaceAll('ي','ی')
 if(['تومان','تومن','toman','tomans'].includes(u))return v.value
 if(['ریال','rial','irr'].includes(u))return v.value/10
 return null
}
const careTitle=()=>t('تقویم مراقبت‌ها','Care calendar')
const careIcon=()=>'<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M3 10h18M8 3v4m8-4v4M8 15h1m3 0h1m3 0h1M8 18h1m3 0h1"/></svg>'
const careLink=()=>btn('careMonth',careIcon()+careTitle()+'<span>'+ (en?'›':'‹')+'</span>','careLink')+
 btn('vetHistory',ic('health')+vetTitle()+'<span>'+(en?'›':'‹')+'</span>','careLink vetLink')
const dateFmt=(options)=>new Intl.DateTimeFormat(en?'en-GB':'fa-IR',{calendar:calendarGregorian?'gregory':'persian',...options})
const displayDate=k=>dateFmt({day:'numeric',month:'long',year:'numeric'}).format(atDay(k))
const datePart=k=>calendarGregorian?atDay(k).getDate():+jal(k).slice(-2)
const monthStart=k=>offset(k,1-datePart(k))
function openMonth(i,key){
 if(!loggedIn||!db.cats[i])return
 if(db.index!==i){db.index=i;day=today();bind()}
 careDay=key;calendarGregorian=greg;careEditing=-1;careFilter=-1;careView='grid';tab='careMonth';draw()
}
function getActivities(){
 const colors=medicineColors()
 const list=(cat.activities||[]).map((item,index)=>({...item,index}))
 // Project older records into the view without copying, converting or moving them.
 cat.care.forEach((v,index)=>{
  const type=[4,5,0,9][v.type],common={type,color:type,detail:v.name,source:'prevent',index}
  list.push({...common,date:v.start,done:true,time:''})
  if(v.next)list.push({...common,date:v.next,done:false,time:v.time,alert:true})
 })
 for(const [date,d] of Object.entries(cat.days)){
  for(const dose of d.rx){
   const unit=dose.unit==='tablet'?t('قرص','tablet'):dose.unit==='drop'?t('قطره','drop'):dose.unit
   list.push({date,type:11+dose.id,color:11+colors[dose.id],detail:n(dose.v)+' '+unit,source:'dose',done:true,time:dose.time})
  }
  d.notes.forEach((v,index)=>{
   if(v.type!==4&&v.type!==5)return
   const type=v.type===4?0:9
   list.push({date,type,color:type,cost:type===0?legacyCost(v):null,detail:v.text+(v.value&&!(type===0&&legacyCost(v)!=null)?' · '+n(v.value)+' '+v.unit:''),source:'notes',done:true,time:'',index})
  })
 }
 return list.sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))
}
function dot(v){
 return '<i aria-hidden="true" class="cDot '+((v.done?'':'hollow')+(v.type>=11?' isDose':''))+'" style="--tone:'+eventColor(v)+'"></i>'
}
function monthDays(key){
 const start=monthStart(key),days=[]
 for(let j=0;j<31;j++){
  const k=offset(start,j)
  if(j>0&&datePart(k)===1)break
  days.push(k)
 }
 return days
}
function gridView(list){
 const days=monthDays(careDay),first=days[0],todayKey=today()
 const byDay=new Map()
 list.forEach(a=>{if(!byDay.has(a.date))byDay.set(a.date,[]);byDay.get(a.date).push(a)})
 const title=dateFmt({month:'long',year:'numeric'}).format(atDay(first))
 const week=t(['ش','ی','د','س','چ','پ','ج'],['Sat','Sun','Mon','Tue','Wed','Thu','Fri'])
 const start=(atDay(first).getDay()+1)%7
 // A medicine always occupies the same row throughout the visible month.
 // Other entries use the first free row, retaining it across adjacent dates.
 const runKey=v=>JSON.stringify([v.type,v.done,v.color,v.type===10?v.detail:''])
 const visible=days.map(k=>new Map((byDay.get(k)||[]).map(v=>[runKey(v),v])))
 const legend=[...new Map(visible.flatMap(day=>[...day.values()].map(v=>[v.type,v]))).values()]
 const order=v=>v.type>=11?v.type-11:cat.meds.length+v.type
 legend.sort((a,b)=>order(a)-order(b))
 const meds=legend.filter(v=>v.type>=11).map(runKey)
 const rows=visible.map(day=>meds.map(key=>day.has(key)?key:null))
 for(let i=0;i<days.length;i++){
  for(const [key,v] of visible[i]){
   if(v.type>=11)continue
   const prev=i>0&&(start+i)%7!==0?rows[i-1].indexOf(key):-1
   if(prev>=0)rows[i][prev]=key
  }
  for(const [key,v] of visible[i]){
   if(v.type>=11||rows[i].includes(key))continue
   let slot=meds.length
   while(rows[i][slot])slot++
   rows[i][slot]=key
  }
 }
 const dateButtons=days.map((k,i)=>{
  const col=(start+i)%7
  const strips=Array.from(rows[i],(key,j)=>{
   if(!key)return '<i class="strip blank"></i>'
   const v=visible[i].get(key)
   const before=col>0&&rows[i-1]?.[j]===key
   const after=col<6&&rows[i+1]?.[j]===key
   const cls=(before?' joinedBefore':'')+(after?' joinedAfter':'')+(v.done?'':' planned')+(v.type>=11?' isDose':'')
   return '<i class="strip'+cls+'" style="--tone:'+eventColor(v)+'"></i>'
  }).join('')
  const label=displayDate(k)+' '+[...visible[i].values()].map(v=>(v.type===10?v.detail:eventLabel(v))+(v.done?'':t('، برنامه‌ریزی شده',' planned'))).join(', ')
  return '<button type="button" data-do="day-'+k+'" class="dateCell'+(k===todayKey?' isToday':'')+'" aria-label="'+safe(label)+'" aria-pressed="'+(careDay===k)+'"><span>'+n(i+1)+'</span><span class="strips" aria-hidden="true">'+strips+'</span></button>'
 }).join('')
 const legendHTML=legend.map(v=>'<small><i aria-hidden="true" class="stripKey" style="--tone:'+eventColor(v)+'"></i>'+safe(eventLabel(v))+'</small>').join('')
 const nav=pair(btn('carePrev',en?'‹':'›','navMonth','aria-label="'+t('ماه قبل','Previous month')+'"'),h(title)+btn('careNext',en?'›':'‹','navMonth','aria-label="'+t('ماه بعد','Next month')+'"'))
 const grid='<div class="monthGrid">'+week.map(w=>'<small>'+w+'</small>').join('')+'<span></span>'.repeat(start)+dateButtons+'</div>'
 const entries=byDay.get(careDay)||[]
 const medFilter=careFilter===-2||careFilter>=11
 const add=medFilter?(careDay<=today()&&(careFilter===-2||!hidden.has(careFilter-11))?btn('calendarDose',ic('plus',16)+t('ثبت مصرف','Log dose'),'solid'):''):btn('addCare',ic('plus',17)+t('ثبت','Add'),'solid')
 return box(nav+grid+(legend.length?'<div class="careLegend">'+legendHTML+'</div>':'')+
  '<small class="stripHint">'+t('نوار پیوسته یعنی ثبت در روزهای پشت‌سرهم. خط‌چین یعنی برنامه‌ریزی شده.','Solid bars connect consecutive logs. Dashed bars show plans.')+'</small>','calendarTile')+
  box(pair(h(displayDate(careDay)),add)+
   (entries.map(v=>activityRow(v)).join(sep)||'<small>'+t('برای این روز موردی ثبت نشده.','No matching events on this date.')+'</small>'),'dayDetails')
}
function activityRow(v,withDate=false){
 const status=v.done?t('انجام شد','Done'):v.date<today()?t('تأیید نشده','Unconfirmed'):t('برنامه‌ریزی شده','Planned')
 const primary=v.type===10?v.detail:eventLabel(v)
 const action=v.source?'oldCare-'+v.source+'-'+v.date:'changeCare-'+v.index
 const info=[withDate?displayDate(v.date):'',v.time?tm(v.time):'',status,v.alert?t('یادآور','Alert'):''].filter(Boolean).join(' · ')
 const canComplete=!v.done&&!v.source&&v.date<=today()
 return '<div class="careItem" style="--tone:'+eventColor(v)+'"><div class="grow"><b>'+dot(v)+safe(primary)+'</b>'+(v.cost!=null?'<strong class="visitMoney">'+(v.done?'':t('برآورد · ','Estimate · '))+money(v.cost)+'</strong>':'')+'<small>'+safe(info)+'</small>'+
 (v.detail&&v.type!==10?'<p>'+safe(v.detail)+'</p>':'')+'</div><div class="rowControls">'+
 (canComplete?btn('doneCare-'+v.index,t('انجام شد','Mark done'),'action'):'')+
 btn(action,v.source?t('دیدن سابقه','View record'):t('ویرایش','Edit'),'note')+'</div></div>'
}
function recentView(list){
 const latest=new Map(),now=today()
 list.filter(v=>v.done&&v.date<=now).forEach(v=>latest.set(v.type===10?'custom:'+v.detail:v.type,v))
 const result=Array.from(latest.values()).reverse().sort((a,b)=>b.date.localeCompare(a.date)||b.time.localeCompare(a.time))
 return box(h(t('آخرین بار برای هر مراقبت','Last completed by type'))+(result.map(v=>{
  const days=Math.round((Date.parse(now)-Date.parse(v.date))/86400000)
  const label=days?n(days)+t(' روز پیش',days===1?' day ago':' days ago'):t('امروز','Today')
  return pair(txt(dot(v)+safe(v.type===10?v.detail:eventLabel(v)),displayDate(v.date)),btn('day-'+v.date,label,'action'))
 }).join(sep)||'<small>'+empty()+'</small>'))
}
function careMonth(){
 const all=getActivities(),list=all.filter(x=>careFilter===-1||(careFilter===-2?x.type>=11:careFilter===-3?x.type<11:x.type===careFilter))
 const buttons=['grid','upcoming','recent'].map((v,i)=>btn('careView-'+v,t(['تقویم','پیش رو','آخرین بار'],['Month','Upcoming','Last done'])[i],v===careView?'solid':'action')).join('')
 const header=pair('<div class="grow"><h3>'+careTitle()+'</h3><small>'+catName()+'</small></div>',btn('careToday',t('امروز','Today'))+btn('careSystem',calendarGregorian?t('شمسی','Solar Hijri'):t('میلادی','Gregorian')))
 const options=[[-1,t('همهٔ موارد','All entries')],[-2,t('فقط داروها','Medicines only')],[-3,t('فقط مراقبت‌ها','Care only')],...cat.meds.map((m,i)=>[11+i,t('دارو · ','Medicine · ')+m]),...careLabels().map((v,i)=>[i,v])]
 const filter='<select aria-label="'+t('فیلتر تقویم','Filter calendar')+'" name="careFilter">'+options.map(([i,v])=>'<option value="'+i+'" '+(careFilter===i?'selected':'')+'>'+safe(v)+'</option>').join('')+'</select>'
 const planned=list.filter(v=>!v.done&&v.date>=today())
 const upcoming=()=>box(pair(h(t('نوبت‌های پیش رو','Upcoming care')),btn('addCare',ic('plus',17)+t('ثبت','Add'),'solid'))+
 (planned.map(v=>activityRow(v,true)).join(sep)||'<small>'+t('هنوز نوبتی ثبت نشده.','No upcoming events.')+'</small>'))
 const addButton=careView==='grid'&&careFilter!==-2&&careFilter<11?btn('addCare',ic('plus',18)+t('ثبت مراقبت','Add care'),'solid'):''
 return header+'<div class="careTabs">'+buttons+'</div><div class="flex calendarTools">'+filter+addButton+'</div>'+(careView==='grid'?gridView(list):careView==='recent'?recentView(list):upcoming())
}
function vetHistory(){
 const records=getActivities().filter(v=>v.type===0)
 const visits=records.filter(v=>v.done).reverse(),planned=records.filter(v=>!v.done)
 const total=visits.reduce((sum,v)=>sum+(v.cost??0),0)
 const missing=visits.filter(v=>v.cost==null).length
 return pair(h(vetTitle()+' · '+catName()),btn('addCare',ic('plus',16)+t('ثبت مراجعه','Add visit'),'solid'))+
 box('<small>'+t('جمع هزینهٔ مراجعات انجام‌شده','Total spent on completed visits')+'</small><h2>'+money(total)+'</h2><small>'+n(visits.length)+t(' مراجعه',' visits')+(missing?' · '+n(missing)+t(' مورد بدون مبلغ',' without a cost'):'')+'</small>','tint')+
 (planned.length?box(h(t('نوبت‌ها','Appointments'))+planned.map(v=>activityRow(v,true)).join(sep)):'')+
 box(h(t('سوابق و هزینه‌ها','Visits and costs'))+(visits.map(v=>activityRow(v,true)).join(sep)||'<small>'+empty()+'</small>'))+
 btn('careMonth',careIcon()+careTitle())
}
function careForm(){
 const old=cat.activities?.[careEditing],future=careDay>today(),type=old?.type??(careFrom==='vetHistory'||careFilter>=11?0:Math.max(0,careFilter))
 const planned=old?!old.done:future
 return box('<form id="activityForm" class="stack">'+
  pair(h(careFrom==='vetHistory'?vetTitle():old?t('ویرایش مراقبت','Edit care'):t('ثبت مراقبت','Add care')),btn('careCancel',cancel(),'note'))+
  (careFrom==='vetHistory'?'<input type="hidden" name="activityType" value="0">':select(t('نوع مراقبت','Care type'),'activityType',careLabels(),type))+
  '<label><span id="careTextLabel">'+(type===0?t('شرح مراجعه و کارهای انجام‌شده','Visit details and procedures'):type===10?t('نام فعالیت','Activity name'):t('توضیح (اختیاری)','Details (optional)'))+'</span><textarea maxlength="400" name="detail" dir="auto" rows="2" '+(type===10?'required':'')+'>'+safe(old?.detail||'')+'</textarea></label>'+
  '<div id="vetCost" '+(type===0?'':'hidden')+'>'+input(t('هزینه به تومان (اختیاری)','Cost in toman (optional)'),'visitCost',old?.cost??'','inputmode="numeric" maxlength="16"')+'</div>'+
  dateInput(t('تاریخ','Date'),'activityDate',old?.date||careDay,true)+
  '<div class="pair">'+select(t('وضعیت','Status'),'activityStatus',t(['انجام شده','برنامه‌ریزی شده'],['Done','Planned']),planned?1:0)+timeInput(t('ساعت','Time'),'activityTime',old?.time||(future?'10:00':new Date().toTimeString().slice(0,5)),true)+'</div>'+
  '<div id="careNotify" '+(planned?'':'hidden')+'>'+check(t('یادآوری در زمان انتخاب‌شده','Remind me at this time'),'alert',old?.alert||false)+'</div>'+
  '<small role="alert"></small>'+save()+(old?btn('deleteCare',t('حذف این مورد','Delete event'),'action rose'):'')+'</form>')
}
function activityUpdate(next,focus){
 const previous=cat.activities
 cat.activities=next
 if(!persist()){cat.activities=previous;return false}
 careDay=focus;careFilter=-1;careView='grid';careEditing=-1;tab=careFrom;draw()
 return true
}
function storeCare(f){
 const date=parseDate(f.get('activityDate')),done=f.get('activityStatus')==='0',time=f.get('activityTime')
 const detail=f.get('detail').trim(),type=+f.get('activityType'),alert=!done&&f.has('alert')
 const warn=s=>{const x=q('#activityForm [role=alert]');x.textContent=s;x.scrollIntoView({block:'nearest'})}
 if(!date)return warn(t('تاریخ شمسی معتبر وارد کن.','Enter a valid Solar Hijri date.'))
 if(type===10&&!detail)return warn(t('اسم فعالیت رو بنویس.','Enter an activity name.'))
 if(done&&date>today())return warn(t('برای تاریخ آینده، وضعیت رو «برنامه‌ریزی شده» بذار.','Choose Planned for a future date.'))
 if(alert&&new Date(date+'T'+time)<=new Date())return warn(t('ساعت یادآوری باید در آینده باشه.','Choose a future time for the alert.'))
 const rawCost=f.get('visitCost').replace(/[۰-۹٠-٩]/g,x=>x.charCodeAt(0)%16).replace(/[,،٬ ]/g,'')
 if(type===0&&rawCost&&!/^[0-9]{1,12}$/.test(rawCost))return warn(t('مبلغ رو به تومان با رقم‌های کامل بنویس.','Enter a whole amount in toman.'))
 const cost=type===0&&rawCost?Number(rawCost):null
 const next=[...(cat.activities||[])]
 next[careEditing<0?next.length:careEditing]={date,time,type,detail,done,color:type,alert,cost}
 if(activityUpdate(next,date)&&alert&&!Diary.allowed())Diary.request()
}
function careAction(a){
 if(a==='vetHistory'){careDay=day;calendarGregorian=greg;tab='vetHistory';draw();return true}
 if(a.startsWith('medColor-')){medicineId=Number(a.slice(9));tab='medColor';draw();return true}
 if(a==='careMonth'){openMonth(db.index,day);return true}
 if(a==='calendarDose'){
  day=careDay;bind();if(careFilter>=11)selected=careFilter-11
  tab='med';draw();return true
 }
 if(a==='careToday'){careDay=today();careView='grid'}
 else if(a==='carePrev'||a==='careNext'){
  const days=monthDays(careDay)
  const next=a==='careNext'?offset(days.at(-1),1):monthStart(offset(days[0],-1))
  if(+jal(next).slice(0,4)<1300||+jal(next).slice(0,4)>1500)return true
  careDay=next
 }
 else if(a==='careSystem')calendarGregorian=!calendarGregorian
 else if(a.startsWith('careView-'))careView=a.slice(9)
 else if(a.startsWith('day-')){careDay=a.slice(4);careView='grid'}
 else if(a==='addCare'||a.startsWith('changeCare-')){
  careFrom=tab
  if(tab==='vetHistory')careDay=day
  careEditing=a==='addCare'?-1:Number(a.split('-')[1])
  if(careEditing>=0)careDay=cat.activities[careEditing].date
  else if(careView==='upcoming'&&careDay<today())careDay=today()
  tab='careForm'
 }
 else if(a==='careCancel'){tab=careFrom;careEditing=-1}
 else if(a==='deleteCare'){
  if(confirm(t('این مورد از تقویم حذف بشه؟','Delete this calendar event?')))activityUpdate(cat.activities.filter((v,i)=>i!==careEditing),careDay)
  return true
 }
 else if(a.startsWith('doneCare-')){
  careFrom=tab
  const next=[...cat.activities],id=Number(a.split('-')[1])
  next[id]={...next[id],done:true,alert:false}
  activityUpdate(next,next[id].date);return true
 }
 else if(a.startsWith('oldCare-')){
  const key=a.slice(-10)
  if(key<=today()){day=key;bind()}
  tab=a.startsWith('oldCare-dose')?'health':a.startsWith('oldCare-notes')?'notes':'prevent'
 }
 else return false
 draw()
 if(a.startsWith('day-'))q('.dayDetails')?.scrollIntoView({block:'nearest'})
 return true
}
root.addEventListener('change',e=>{
 const el=e.target
 if(el.name==='careFilter'){careFilter=+el.value;draw();return}
 if(tab!=='careForm')return
 if(el.name==='activityType'){
  q('#vetCost').hidden=el.value!=='0'
  q('[name=detail]').required=el.value==='10'
  q('#careTextLabel').textContent=el.value==='0'?t('شرح مراجعه و کارهای انجام‌شده','Visit details and procedures'):el.value==='10'?t('نام فعالیت','Activity name'):t('توضیح (اختیاری)','Details (optional)')
 }
 if(el.name==='activityDate'&&parseDate(el.value)>today())q('[name=activityStatus]').value='1'
 q('#careNotify').hidden=q('[name=activityStatus]').value==='0'
})
