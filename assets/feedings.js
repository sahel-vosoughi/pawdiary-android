'use strict'
// A planned portion and an eaten portion are distinct records. Only the latter
// counts toward the daily totals. Stable IDs survive changes of time and order.
let pendingSlot=null
const slots=()=>cat.feedings||[]
const slotTitle=()=>t('برنامهٔ وعده‌ها','Meal schedule')
const slotLabel=(s,c)=>[(kinds()[s.kind]??c.types?.[s.kind-5]?.name),s.name].filter(Boolean).join(' · ')
const feedingData=(s,c)=>tm(s.time)+' · '+slotLabel(s,c)+' · '+grams(s.g)
function feedingEvents(c,i){
 const recorded=new Set((c.days[today()]?.logs||[]).map(m=>m.slot))
 return (c.feedings||[]).filter(s=>s.alert).map(s=>({
   section:'feed',kind:'feed',cat:i,date:'',time:s.time,slot:s.id,skip:recorded.has(s.id)?today():'',
   title:(c.nick||c.name)+t(' · وقت غذا',' · Meal time'),body:feedingData(s,c)
 }))
}
function slotSummary(){
 const list=slots()
 if(!list.length)return btn('schedule',ic('clock',18)+slotTitle(),'action')
 const now=new Date().toTimeString().slice(0,5)
 const rest=list.filter(s=>!logs.some(m=>m.slot===s.id))
 const next=rest.find(s=>s.time>=now)
 const title=day!==today()?slotTitle():!rest.length?t('همهٔ وعده‌ها ثبت شدن','All meals logged'):next?t('وعدهٔ بعدی','Next meal'):t('وعده‌های ثبت‌نشده','Unlogged meals')
 const info=day===today()&&rest.length?safe(feedingData(next||rest[0],cat)):n(list.length)+t(' وعده در روز',' meals a day')
 return '<div class="flex feedingNext">'+ic('clock',20)+txt(title,info)+btn('schedule',t('برنامه','Schedule'),'action')+'</div>'
}
function schedule(){
 const list=slots()
 const planned=[0,1].map(i=>list.filter(s=>types()[s.kind].i===i).reduce((a,s)=>a+s.g,0))
 const total=planned.map((v,i)=>'<div class="plannedTotal">'+food(i)+'<b>'+grams(v)+'</b></div>').join('')
 const rows=list.map((s,i)=>{
  const logged=logs.find(m=>m.slot===s.id)
  return '<div class="flex feedRow"><div class="feedTime"><b dir="ltr">'+tm(s.time)+'</b><small>'+ic(s.alert?'bell':'clock',14)+(s.alert?t('روشن','On'):t('خاموش','Off'))+'</small></div>'+
  txt(mealLabel(s),grams(s.g)+(logged?t(' · ثبت‌شده ',' · Logged ')+grams(logged.g):''))+
  btn('serve'+i,logged?t('ویرایش ثبت','Edit log'):t('ثبت مصرف','Log meal'),logged?'note':'action')+'</div>'
 }).join(sep)
 return box(pair(h(slotTitle()),btn('scheduleEdit',list.length?t('تغییر برنامه','Edit plan'):t('ساخت برنامه','Create plan'),'solid'))+
  (list.length?'<small>'+catName()+' · '+n(list.length)+t(' وعده در روز',' meals daily')+'</small><div class="pair">'+total+'</div>':
  '<small>'+t('تعداد وعده‌ها، ساعت، نوع غذا و مقدار هر وعده رو مشخص کن.','Choose the daily meal count, times, foods and grams.')+'</small>'),'tint')+
  (rows?box(h(t('وعده‌های امروز','Today’s meals'))+rows+'<small>'+t('فقط مقداری که ثبت می‌کنی به غذای خورده‌شده اضافه می‌شه.','Only logged portions count toward intake.')+'</small>'):'')+
  box(h(t('اعلان وعده‌ها','Meal alerts'))+notificationControls())
}
function notificationControls(){
 const ok=Diary.allowed(),precise=Diary.exact()
 return '<div class="stack" id="mealAccess">'+
 (ok?'<small>'+t('اعلان‌ها فعال‌اند.','Notifications are enabled.')+'</small>':btn('request',t('اجازهٔ ارسال اعلان','Enable notifications'),'solid'))+
 (!precise?'<small>'+t('بدون مجوز «هشدارها و یادآورها»، اندروید ممکنه اعلان رو دیرتر نشون بده.','Android may delay alerts without Alarms & reminders access.')+'</small>'+btn('exact',t('تنظیم زمان دقیق','Allow exact alarms')):'')+'</div>'
}
function slotId(){
 const r=new Uint32Array(2);crypto.getRandomValues(r)
 return Array.from(r,x=>x.toString(16).padStart(8,'0')).join('')
}
function feedingRow(s){
 const k=s?.kind??0
 return '<fieldset class="slot stack" data-slot="'+(s?.id||slotId())+'">'+
 pair('<b class="slotNo"></b>',btn('dropSlot',t('حذف','Remove'),'note'))+
 '<div class="pair">'+timeInput(t('ساعت','Time'),'feedTime',s?.time||'',true)+
 input(t('مقدار (گرم)','Grams'),'feedG',s?.g??'','type="number" step="0.1" min="0.1" max="3000" inputmode="decimal" required')+'</div>'+
 '<label>'+t('نوع غذا','Food type')+'<select name="feedKind">'+typeOptions(k)+'</select></label>'+
 '<div class="customFeed stack" hidden>'+textField(t('نام نوع جدید','New food type'),'feedType')+
 select(t('گروه','Group'),'feedGroup',[food(0),food(1)],0)+'</div>'+
 input(t('نام غذا یا برند (اختیاری)','Recipe or brand (optional)'),'feedLabel',s?.name||'','maxlength="48" dir="auto" list="food-names"')+
 check(t('اعلان روزانه برای این وعده','Daily reminder for this meal'),'feedAlert',s?.alert??true)+'</fieldset>'
}
function scheduleEdit(){
 const names=[...new Set(slots().map(s=>s.name).concat(Object.values(cat.days).flatMap(d=>d.logs.map(m=>m.name))).filter(Boolean))]
 return box(h(t('چند وعده در روز؟','How many meals a day?'))+
 '<div class="counter">'+btn('lessSlot','−','action','aria-label="'+t('کاهش تعداد','Fewer meals')+'"')+
 '<b id="feedCount" aria-live="polite"></b>'+btn('moreSlot','＋','action','aria-label="'+t('افزایش تعداد','More meals')+'"')+'</div>'+
 '<small>'+t('وعده‌ها هر روز به وقت گوشی تکرار می‌شن. ساعت و مقدار هر کدوم رو وارد کن.','Meals repeat daily in local time. Set the time and portion for each.')+'</small>','tint')+
 '<form class="stack" id="scheduleForm"><datalist id="food-names">'+names.map(a=>'<option value="'+safe(a)+'"></option>').join('')+'</datalist>'+
 '<div class="stack" id="feedRows">'+(slots().length?slots():[null]).map(feedingRow).join('')+'</div>'+
 btn('appendSlot',ic('plus',17)+t('افزودن وعده','Add meal'))+
 box('<div id="feedTotal" class="stack"></div><small role="alert"></small><button type="submit" class="solid">'+t('ذخیرهٔ برنامه','Save schedule')+'</button>'+btn('schedule',cancel()))+'</form>'
}
function updateFeedingTotals(){
 const rows=[...root.querySelectorAll('.slot')],amount=[0,0]
 rows.forEach((row,i)=>{
  row.querySelector('.slotNo').textContent=t('وعدهٔ ','Meal ')+n(i+1)
  const k=row.querySelector('[name=feedKind]').value
  const group=k==='add'?+row.querySelector('[name=feedGroup]').value:types()[+k].i
  amount[group]+=Math.max(0,+row.querySelector('[name=feedG]').value)
 })
 q('#feedCount').textContent=n(rows.length)+t(' وعده',' meals')
 q('[data-do=lessSlot]').disabled=!rows.length
 const goal=goals(cat.plan)
 renderMarkup(q('#feedTotal'),h(t('جمع برنامهٔ روزانه','Daily scheduled portions'))+amount.map((v,i)=>pair(food(i),'<b>'+grams(v)+(goal[i]!=null?t(' · هدف ',' · Goal ')+grams(goal[i]):'')+'</b>')).join(''))
}
function scheduleAction(a,target){
 if(a==='schedule'){day=today();bind();tab='schedule';draw();return true}
 if(a==='exact'){Diary.requestExact();return true}
 if(a==='scheduleEdit'){tab=a;draw();return true}
 if(a.startsWith('serve')){openFeeding(db.index,slots()[+a.slice(5)].id,today());return true}
 if(a==='lessSlot'||a==='dropSlot'){
  const row=target.closest('.slot')||q('#feedRows').lastElementChild
  if(row&&(!row.querySelector('[name=feedG]').value||confirm(t('این وعده از برنامه حذف بشه؟','Remove this planned meal?'))))row.remove()
  updateFeedingTotals();return true
 }
 if(a==='moreSlot'||a==='appendSlot'){
  renderMarkup(q('#feedRows'),feedingRow(null),'append');updateFeedingTotals()
  if(a==='appendSlot')q('#feedRows').lastElementChild.scrollIntoView({block:'start'})
  return true
 }
 return false
}
root.addEventListener('change',e=>{
 if(tab!=='scheduleEdit')return
 if(e.target.name==='feedKind'){
  const custom=e.target.closest('.slot').querySelector('.customFeed')
  custom.hidden=e.target.value!=='add'
  custom.querySelector('input').required=!custom.hidden
 }
 updateFeedingTotals()
})
root.addEventListener('input',e=>{if(tab==='scheduleEdit'&&e.target.name==='feedG')updateFeedingTotals()})
function saveSchedule(){
 const list=[],additions=[],original=types(),rows=root.querySelectorAll('.slot')
 for(const row of rows){
  const element=k=>row.querySelector('[name='+k+']'),value=k=>element(k).value.trim()
  let kind=value('feedKind')
  if(kind==='add'){
   const name=value('feedType'),i=+value('feedGroup'),key=nameKey(name)
   if(!key){note(t('اسم نوع غذا رو وارد کن.','Enter a food type.'));element('feedType').focus();return}
   const known=original.concat(additions)
   kind=known.findIndex(v=>nameKey(v.name)===key)
   if(kind<0){kind=known.length;additions.push({name,i})}
   else if(known[kind].i!==i){note(t('این اسم در گروه دیگری ثبت شده.','This name belongs to a different group.'));element('feedType').focus();return}
  }
  list.push({id:row.dataset.slot,kind:+kind,name:value('feedLabel'),g:+value('feedG'),time:value('feedTime'),alert:element('feedAlert').checked})
 }
 list.sort((a,b)=>a.time.localeCompare(b.time))
 const oldFeedings=cat.feedings,oldTypes=cat.types
 cat.types=(oldTypes||[]).concat(additions);cat.feedings=list
 commit()
 if(!persist()){cat.types=oldTypes;cat.feedings=oldFeedings;return}
 tab='schedule';draw()
 if(list.some(x=>x.alert)&&!Diary.allowed())Diary.request()
}
function openFeeding(index,id,date){
 if(!loggedIn||!db.cats[index])return
 db.index=index;day=today();bind()
 const item=slots().find(s=>s.id===id)
 if(!item||date!==day){tab='schedule';draw();note(t('برنامهٔ امروز رو بررسی کن.','Check today’s schedule.'));return}
 pendingSlot=item
 editing=logs.findIndex(m=>m.slot===id)
 tab='meal'+types()[item.kind].i
 draw()
}
