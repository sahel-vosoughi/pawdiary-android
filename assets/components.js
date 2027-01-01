// Parse only into an inert template. Validate every node before moving it into the live UI.
const renderMarkup=(()=>{
 const policy=window.trustedTypes?.createPolicy('paw-ui',{createHTML:text=>text})
 const tags=new Set('b br button circle datalist details div ellipse fieldset form g h2 h3 i input label option p path rect select small span strong summary svg textarea'.split(' '))
 const attrs=new Set('aria-expanded aria-hidden aria-label aria-live aria-pressed aria-current autocapitalize autocomplete checked class cx cy d data-do data-slot dir disabled fill height hidden id inputmode list max maxlength min minlength name placeholder r required role rows rx ry selected spellcheck step stroke stroke-dasharray stroke-linecap stroke-linejoin stroke-width style transform type value viewbox width x y'.split(' '))
 return (target,text,mode='content')=>{
  const template=document.createElement('template')
  template.innerHTML=policy?policy.createHTML(text):text
  const tree=template.content
  for(const node of tree.querySelectorAll('*')){
   if(!tags.has(node.localName))throw Error('Unsupported element')
   for(const a of node.attributes){
    if(!attrs.has(a.name.toLowerCase())||a.namespaceURI)throw Error('Unsupported attribute')
    if(['style','fill','stroke'].includes(a.name)&&/url\s*\(/i.test(a.value))throw Error('Unsupported resource')
   }
  }
  if(mode==='append')target.append(tree)
  else if(mode==='replace')target.replaceWith(tree)
  else target.replaceChildren(tree)
 }
})()
const root=document.getElementById('diary'),q=x=>root.querySelector(x),phone=q('.pd')
const shapes={
menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
cat:'<path d="M3 11 3.2 4Q3 2 5 3l4 3q3-1 6 0l4-3q2-1 2 1v7c4 13-22 13-18 0Z" fill="var(--wash)"/><path d="M8 11v1m8-1v1m-6 2q2 2 4 0M2 14l3 1m17-1-3 1"/>',
home:'<path d="M3 10 10 4q2-2 4 0l7 6v9q0 2-2 2h-4v-6H9v6H5q-2 0-2-2Z"/>',
food:'<path d="M2 12h20l-3 7H5L2 12Zm4 7v2h12v-2M4 12q-1-5 4-5c0-5 7-5 8 0q5-1 4 5m-11-2 1-1m4 0 1 1"/>',
pot:'<path d="M4 10h16v6q0 4-4 4H8q-4 0-4-4Zm-3 2h3m16 0h3M3 7h18L16 4H8ZM11 4V2h2v2"/>',
plus:'<path d="M5 12h14M12 5v14"/>',
health:'<path d="M4 13C-3 5 7 0 12 7c5-7 15-2 8 6l-8 8-5-5M2 13h5l2-4 3 7 2-4h3"/>',
pill:'<path d="M4 12 12 4c5-5 13 3 8 8l-8 8c-5 5-13-3-8-8Zm4-4 8 8"/>',
scale:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M7 8q5-4 10 0l-2 4H9Zm5 4 1-3"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
bell:'<path d="M4 17q2-2 2-8a6 6 0 0 1 12 0q0 6 2 8H4Zm6 3q2 2 4 0"/>',
drop:'<path d="M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0C19 10 14 6 12 2Z"/>',
paw:'<g fill="currentColor" stroke="none"><ellipse cx="9" cy="6" rx="1.8" ry="2.6"/><ellipse cx="14" cy="5.6" rx="1.7" ry="2.5"/><ellipse cx="5" cy="10" rx="1.7" ry="2.3" transform="rotate(-27 5 10)"/><ellipse cx="18" cy="9" rx="1.7" ry="2.3" transform="rotate(25 18 9)"/><path d="M8 13Q12 6 16 13C22 19 17 21 13 19S6 22 5 18Q4 16 8 13"/><path d="M20 14l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8Z" fill="var(--berry)"/></g>'}
let en=false,greg=false,tab='home',logs=[],weight=null,water=0,review='23:30',rx=[],selected=0
const t=(f,e)=>en?e:f,n=x=>x.toLocaleString(en?'en-US':'fa-IR',{maximumFractionDigits:3}),grams=x=>n(x)+t(' گرم',' g'),tm=x=>en?x:x.replace(/[0-9]/g,k=>'۰۱۲۳۴۵۶۷۸۹'[k]),ic=(k,w=22)=>'<svg viewBox="0 0 24 24" width="'+w+'" height="'+w+'" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" aria-hidden="true">'+shapes[k]+'</svg>',btn=(a,b,c='action',d='')=>'<button type="button" class="'+c+'" data-do="'+a+'" '+d+'>'+b+'</button>',pair=(a,b)=>'<div class="apart">'+a+b+'</div>',box=(a,b='')=>'<div class="tile stack '+b+'">'+a+'</div>',txt=(a,b)=>'<div class="grow"><b>'+a+'</b><small>'+b+'</small></div>',line=(k,a,b,c='',pink=false)=>'<div class="flex"><div class="icon '+(pink?'rose':'')+'">'+ic(k)+'</div>'+txt(a,b)+c+'</div>',h=x=>'<h3>'+x+'</h3>',sep='<div class="sep"></div>',photo=(big=false)=>'<span class="photo '+(big?'bigphoto':'')+'" role="img" aria-label="'+t('گربه','Cat')+'"></span>',food=i=>i?t('غذای مرطوب','Wet food'):t('غذای خشک','Dry food'),waterLabel=()=>t(['نامشخص','کمتر از معمول','مثل همیشه','بیشتر از معمول'],['Unknown','Less than usual','As usual','More than usual']),dt=x=>new Intl.DateTimeFormat(en?'en-GB':'fa-IR',{calendar:greg?'gregory':'persian',day:'numeric',month:'long',year:'numeric'}).format(x),empty=()=>t('هنوز ثبت نشده','No entry yet'),sum=i=>logs.filter(v=>v.i===i).reduce((a,v)=>a+v.g,0),save=()=>'<button class="solid" type="submit">'+t('ذخیره','Save')+'</button>'
const safe=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const nameKey=s=>s.trim().normalize('NFKC').toLowerCase().replaceAll('ي','ی').replaceAll('ك','ک').replace(/[\s‌]+/g,' ')
const kinds=()=>t(['غذای خشک','خانگی','پوچ','کنسرو','سایر مرطوب‌ها'],['Dry food','Homemade','Pouch','Canned','Other wet food'])
const preset=()=>t('ثبت برند دلخواه','Optional brand')
let editing=-1,archiving=-1
let extra=[],hidden=new Set()
const medName=i=>safe(extra[i])
const allIds=()=>Array.from({length:extra.length},(_,i)=>i)
const active=()=>allIds().filter(i=>!hidden.has(i))
const doseText=d=>tm(d.time)+' · '+n(d.v)+' '+(d.unit==='tablet'?t('قرص','tablet'):d.unit==='drop'?t('قطره','drop'):safe(d.unit))
const types=()=>kinds().map((name,k)=>({name,i:k===0?0:1})).concat(cat.types||[])
const mealLabel=m=>[types()[m.kind]?.name||food(m.i),m.name].filter(Boolean).map(safe).join(' · ')
const sortedMeals=()=>logs.map((v,id)=>({v,id})).reverse().sort((a,b)=>b.v.time.localeCompare(a.v.time))
const cancel=()=>t('انصراف','Cancel')
function progress(i){
 const used=Math.round(sum(i)*1000)/1000,goal=goals(cat.plan)[i]
 const fraction=goal?used/goal*100:0
 const title=goal==null?grams(used)+' · '+t('بدون هدف','No goal'):n(used)+t(' از ',' of ')+grams(goal)
 const more=goal!=null&&used>goal?'<small>'+grams(used-goal)+t(' بیشتر از هدف',' over goal')+'</small>':''
 return '<div class="progressGroup">'+pair('<b class="flex">'+ic(i?'pot':'food',19)+food(i)+'</b>','<span>'+title+'</span>')+
 '<div class="meter" role="img" aria-label="'+food(i)+' '+title+'"><div class="'+(i?'wetColor':'dryColor')+'" style="width:'+Math.min(100,fraction||(!goal&&goal===0&&used?100:0))+'%"></div></div>'+more+'</div>'
}
function meals(){
 const recent=sortedMeals()[0]?.v
 const info=recent?txt(mealLabel(recent),t('آخرین وعده · ','Last meal · ')+tm(recent.time)+' · '+grams(recent.g)):txt(t('هنوز وعده‌ای ثبت نشده','No meals logged yet'),t('غذای خشک یا مرطوب','Dry or wet food'))
 return box(pair(h(t('تغذیه','Food')),btn('meal0',ic('plus',17)+t('ثبت وعده','Log meal'),'solid'))+
 '<div class="flex summary">'+info+btn('food',t('همهٔ وعده‌ها','All meals'),'note')+'</div>'+
 progress(0)+progress(1)+btn('planner',cat.plan?t('ویرایش هدف روزانه','Edit daily goals'):t('تعیین هدف روزانه','Set daily goals'),'note')+slotSummary())
}
function foodDonut(items,caption){
 const values=[0,1].map(i=>items.filter(m=>m.i===i).reduce((a,v)=>a+v.g,0))
 const total=values[0]+values[1],dry=total?100*values[0]/total:0
 const legend=values.map((v,i)=>'<div class="key"><b><i class="'+(i?'wetColor':'dryColor')+'"></i>'+food(i)+'</b><small>'+grams(v)+(total?' · '+n(Math.round(v/total*1000)/10)+'%':'')+'</small></div>').join('')
 const arc=total?'<circle cx="60" cy="60" r="48" stroke="#ed87ad"/><circle cx="60" cy="60" r="48" stroke="#9362da" transform="rotate(-90 60 60)" stroke-dasharray="'+(dry*0.96*Math.PI)+' '+(96*Math.PI)+'"/>':'<circle cx="60" cy="60" r="48" stroke="var(--edge)"/>'
 return box(h(t('ترکیب غذا بر اساس وزن','Food mix by weight'))+'<small>'+caption+'</small><div class="donutWrap">'+
 '<div class="ring"><svg viewBox="0 0 120 120" stroke-width="16" fill="none" aria-hidden="true">'+arc+'</svg><div><b>'+n(total)+'</b><small>'+t('گرم','grams')+'</small></div></div><div class="stack grow">'+legend+'</div></div>'+
 (!total?'<small>'+t('با ثبت اولین وعده، سهم هر غذا روی نمودار مشخص می‌شه.','Log a meal to see the breakdown.')+'</small>':''))
}
function foodpage(){
 const list=sortedMeals().map(({v,id})=>pair(txt(mealLabel(v),food(v.i)+' · '+tm(v.time)+' · '+grams(v.g)),btn('editmeal'+id,t('ویرایش','Edit')))).join(sep)
 return btn('schedule',ic('clock',18)+slotTitle())+foodDonut(logs,dt(atDay(day)))+box(pair(h(t('وعده‌ها','Meals')),btn('meal0',ic('plus',17)+t('ثبت وعده','Log meal'),'solid'))+(list||'<small>'+empty()+'</small>'))+planCard()
}
function typeOptions(k){
 return types().map((v,id)=>'<option value="'+id+'" '+(id===k?'selected':'')+'>'+safe(v.name)+(id>=5?' · '+food(v.i):'')+'</option>').join('')+
 '<option value="add">'+t('＋ افزودن نوع جدید…','＋ Add food type…')+'</option>'
}
function mealForm(field,clock,now){
 const old=logs[editing]||pendingSlot,i=+tab.at(-1),kind=old?.kind??i
 const names=[...new Set(Object.values(cat.days).flatMap(d=>d.logs).map(m=>m.name).filter(Boolean))]
 return box('<form class="stack">'+h(editing>=0?t('ویرایش وعده','Edit meal'):t('ثبت وعده','Log meal'))+
 (pendingSlot?'<div class="tint result">'+txt(t('وعدهٔ برنامه‌ریزی‌شده','Scheduled meal'),safe(feedingData(pendingSlot,cat)))+'<small>'+t('مقدار واقعی خورده‌شده رو تأیید کن.','Confirm what was actually eaten.')+'</small></div>':'')+
 '<label>'+t('نوع غذا','Food type')+'<select name="kind">'+typeOptions(kind)+'</select></label>'+
 '<div class="newKind" hidden>'+textField(t('نام نوع جدید','New food type'),'custom')+select(t('گروه غذایی','Category'),'group',[food(0),food(1)],i)+btn('addType',t('افزودن به فهرست','Add to menu'))+'<small role="alert"></small></div>'+
 '<label>'+t('نام غذا یا برند (اختیاری)','Recipe or brand (optional)')+'<input autocomplete="off" type="text" name="label" maxlength="48" dir="auto" list="food-names" value="'+safe(old?.name||'')+'" placeholder="'+place(kind)+'"></label>'+
 '<datalist id="food-names">'+names.map(a=>'<option value="'+safe(a)+'"></option>').join('')+'</datalist>'+
 field(t('مقدار خورده‌شده به گرم','Amount eaten in grams'),3000,0.1,old?.g??'')+
 '<div class="measures">'+[5,10,20,30].map(v=>btn('grams'+v,grams(v))).join('')+'</div>'+clock(old?.time??now)+
 '<button type="submit" class="solid">'+(editing>=0?t('ذخیرهٔ تغییرات','Save changes'):t('ثبت وعده','Log meal'))+'</button>'+
 '<div class="pair">'+btn(pendingSlot?'schedule':'food',cancel())+(editing>=0?btn('remove'+editing,t('حذف وعده','Delete meal'),'action rose'):'')+'</div></form>')
}
function place(k){return [preset(),t('مثلاً مرغ و کدو','e.g. Chicken and squash'),t('برند و طعم پوچ','Pouch brand and flavor'),t('برند کنسرو','Can brand')][k]||t('نام محصول','Product name')}
function saveType(){
 const s=q('[name=kind]'),name=q('[name=custom]').value.trim(),key=nameKey(name)
 if(!key){q('.newKind [role=alert]').textContent=t('نام این نوع غذا رو بنویس.','Enter a food type.');return null}
 const existing=types().findIndex(v=>nameKey(v.name)===key)
 if(existing>=0){q('.newKind [role=alert]').textContent=t('این گزینه از قبل در فهرست هست.','Already on the menu.');return null}
 cat.types=cat.types||[]
 cat.types.push({name,i:+q('[name=group]').value})
 if(!persist()){cat.types.pop();return null}
 const id=types().length-1
 renderMarkup(s,typeOptions(id));s.dispatchEvent(new Event('change',{bubbles:true}))
 q('[name=custom]').value=''
 return id
}
root.addEventListener('change',e=>{
 if(e.target.name!=='kind')return
 const isNew=e.target.value==='add'
 q('.newKind').hidden=!isNew
 q('[name=custom]').required=isNew
 q('.newKind [role=alert]').textContent=''
 q('[name=label]').placeholder=place(+e.target.value)
 if(isNew)q('[name=custom]').focus()
})
function health(){
 const rows=active().map(i=>{
 const doses=rx.filter(m=>m.id===i)
 return '<div class="flex">'+medColorButton(i)+txt(medName(i),doses.length?doseText(doses.at(-1)):empty())+btn('archive'+i,t('حذف','Remove'),'action rose','aria-label="'+t('حذف ','Remove ')+medName(i)+'"')+'</div>'
 }).join(sep)
 const hist=rx.slice().reverse().sort((a,b)=>b.time.localeCompare(a.time)).map(d=>txt(medName(d.id)+(hidden.has(d.id)?t(' (بایگانی)',' (archived)'):''),doseText(d)+btn('undodose'+rx.indexOf(d),t('حذف ثبت','Delete entry'),'note'))).join(sep)
 return careLink()+shopLink()+box(pair(h(t('داروها','Medicines')),btn('newmed',ic('plus',16)+t('افزودن دارو','Add medicine')))+
 (rows||'<small>'+t('داروی فعالی وجود ندارد.','No active medicines.')+'</small>')+
 (rows?btn('med',t('ثبت مصرف','Log dose'),'solid'):'')+
 (hidden.size?btn('archived',t('داروهای حذف‌شده','Removed medicines')+' ('+n(hidden.size)+')'):'')+
 line('bell',t('مرور شبانه','Nightly review'),cat.reviewOn?tm(review):t('خاموش','Off'),btn('alarms',t('یادآورها','Reminders')),true))+
 (hist?box(h(t('سابقهٔ مصرف','Medication history'))+hist):'')+
 box(h(t('اندازه‌گیری‌ها','Measurements'))+line('scale',t('وزن','Weight'),weight?n(weight)+t(' کیلوگرم',' kg'):empty(),btn('weight',t('ثبت','Log')))+sep+line('health',t('وضعیت بدنی','Body condition'),condition(),btn('bcs',t('ثبت امتیاز','Log BCS')))+sep+line('drop',t('آب خوردن','Drinking'),waterLabel()[water],btn('water',t('انتخاب','Select')),true))+
 moreCare()
}
function medicineForm(field,clock,now){
 if(tab==='newmed')return box('<form class="stack">'+h(t('افزودن دارو','Add medicine'))+
 '<label>'+t('نام دارو','Medicine name')+'<input type="text" dir="auto" name="title" maxlength="50" required autocomplete="off"></label><small role="alert"></small><button class="solid" type="submit">'+t('افزودن به فهرست','Add to list')+'</button>'+btn('health',cancel())+'</form>')
 if(tab==='confirm')return box(h(t('حذف از فهرست داروها؟','Remove from medicines?'))+'<b class="wrapname">'+medName(archiving)+'</b><p class="sml">'+t('سابقهٔ مصرف باقی می‌مونه و می‌تونی این دارو رو دوباره به فهرست برگردونی.','Past entries stay in the log. You can restore this medicine later.')+'</p>'+btn('confirmRemove',t('حذف از فهرست','Remove from list'),'solid')+btn('health',cancel()))
 if(tab==='archived')return box(h(t('داروهای حذف‌شده','Removed medicines'))+[...hidden].map(i=>pair(txt(medName(i),''),btn('restore'+i,t('بازگردانی','Restore')))).join(sep)+btn('health',t('بازگشت','Back')))
 if(!active().length)return box(h(t('داروها','Medicines'))+btn('newmed',t('افزودن دارو','Add medicine'),'solid')+btn('health',t('مدیریت داروها','Manage medicines')))
 if(!active().includes(selected))selected=active()[0]
 return box('<form class="stack">'+pair(h(t('ثبت مصرف دارو','Log a dose')),btn('health',t('مدیریت داروها','Manage medicines')))+
 '<label>'+t('دارو','Medicine')+'<select name="drug">'+active().map(i=>'<option value="'+i+'" '+(i===selected?'selected':'')+'>'+medName(i)+'</option>').join('')+'</select></label>'+
 field(t('مقدار مصرف‌شده طبق نسخه','Dose given as prescribed'),99999,.001)+
 '<label>'+t('واحد','Unit')+'<select name="unit" required><option value="">'+t('انتخاب واحد','Select unit')+'</option><option>mL</option><option>mg</option><option>g</option><option value="drop">'+t('قطره','drop')+'</option><option value="tablet">'+t('قرص','tablet')+'</option></select></label>'+clock(now)+
 '<small role="alert"></small>'+save()+btn('newmed',ic('plus',16)+t('افزودن دارو','Add medicine'))+btn('home',cancel())+'</form>')
}
function home(){return '<div class="tile welcome">'+ic('paw',74)+'<small>'+t('دفتر روزانه','Daily diary')+'</small><h2>'+safe(cat.nick||cat.name)+'</h2><p class="sml">'+catSummary()+'</p></div>'+meals()+'<div class="pair">'+btn('weight',pair('<b>'+t('وزن','Weight')+'</b>',ic('scale',20))+'<span>'+(weight?n(weight)+t(' کیلوگرم',' kg'):t('ثبت وزن','Log weight'))+'</span><small>'+condition()+'</small>','tile')+btn('health',pair('<b>'+t('داروها','Medicines')+'</b>',ic('pill',20))+'<span>'+n(rx.filter(Boolean).length)+t(' ثبت',' logged')+'</span><small>'+t('مرور شبانه · ','Review · ')+(cat.reviewOn?tm(review):t('خاموش','Off'))+'</small>','tile')+'</div>'}
function edit(){
let form='',x=tab
const field=(label,max,step,v='')=>'<label>'+label+'<input name="amount" type="number" step="'+step+'" min="'+step+'" max="'+max+'" required inputmode="decimal" value="'+v+'"></label>',clock=(v)=>'<label>'+t('ساعت','Time')+'<input name="moment" type="time" required value="'+v+'"></label>',now=new Date().toTimeString().slice(0,5)
if(x==='quick')return box(h(t('ثبت سریع','Quick log'))+btn('notes',t('یادداشت و مراقبت','Notes and care'))+btn('prevent',t('واکسن و ضدانگل','Vaccination and deworming'))+['meal0','meal1','weight','med','water'].map((a,i)=>btn(a,ic(['food','pot','scale','pill','drop'][i])+[food(0),food(1),t('وزن','Weight'),t('دارو','Medicine'),t('آب خوردن','Water')][i])).join(''))
if(x==='water')return box(h(t('میزان آب خوردن','Drinking'))+waterLabel().map((a,i)=>btn('drink'+i,a,i===water?'solid':'action')).join(''))
if(x.startsWith('meal'))return mealForm(field,clock,now)
if(x==='weight')form=h(t('وزن','Weight'))+field(t('وزن به کیلوگرم','Weight in kg'),50,0.001,weight||'')
if(['med','newmed','archived','confirm'].includes(x))return medicineForm(field,clock,now)
return box('<form class="stack">'+form+save()+btn('home',t('انصراف','Cancel'))+'</form>')
}
root.addEventListener('click',e=>{
 const a=e.target.closest('button[data-do]')?.dataset.do
 if(!a)return
 if(handleAction(a,e.target))return; if(a==='lang')en=!en
 else if(a==='calendar')greg=!greg
 
 else if(a.startsWith('drink')){water=+a.at(-1);tab='health'}
 else if(a.startsWith('grams')){q('input[name=amount]').value=a.slice(5);return}
 else if(a.startsWith('editmeal')){pendingSlot=null;editing=+a.slice(8);tab='meal'+logs[editing].i}
 else if(a.startsWith('meal')){pendingSlot=null;editing=-1;tab=a}
 else if(a.startsWith('remove')){if(!confirm(t('وعده حذف بشه؟','Delete meal?')))return;logs.splice(+a.slice(6),1);editing=-1;tab='food'}
 else if(/^archive[0-9]+$/.test(a)){archiving=+a.slice(7);tab='confirm'}
 else if(a==='confirmRemove'){hidden.add(archiving);archiving=-1;tab='health'}
 else if(a.startsWith('restore')){hidden.delete(+a.slice(7));tab='health'}
 else tab=a
 sync()
})
root.addEventListener('submit',e=>{
 e.preventDefault()
 const f=new FormData(e.target),v=+f.get('amount'),time=f.get('moment')
 const warn=s=>q('[role=alert]').textContent=s
 if(!loggedIn){authSubmit(f);return}
 if(handleForm(f))return; if(tab.startsWith('meal')){
  const kind=f.get('kind')==='add'?saveType():+f.get('kind');if(kind===null)return
  const slot=logs[editing]?.slot||pendingSlot?.id
  if(slot&&logs.some((m,index)=>m.slot===slot&&index!==editing)){note(t('این وعده قبلاً ثبت شده.','Already logged.'));return}
  logs[editing<0?logs.length:editing]={i:types()[kind].i,kind,g:v,time,name:f.get('label').trim(),slot}
  pendingSlot=null
  tab=editing<0?'home':'food';editing=-1
 }else if(tab==='weight'){weight=v;tab='health'}
 else if(tab==='newmed'){
  const name=f.get('title').trim(),key=nameKey(name)
  if(!key)return warn(t('نام دارو را بنویس.','Enter a medicine name.'))
  const prev=allIds().find(i=>nameKey(extra[i])===key)
  if(prev!==undefined){
   if(hidden.has(prev))return warn(t('این دارو در «داروهای حذف‌شده» است. از همان بخش بازگردانی کن.','Restore this medicine from Removed medicines.'))
   return warn(t('این دارو از قبل در فهرست هست.','This medicine is already on the list.'))
  }
  extra.push(name);selected=extra.length-1;tab='health'
 }else if(tab==='med'){
  selected=+f.get('drug')
  if(rx.some(d=>d.id===selected&&d.time===time))return warn(t('این نوبت قبلاً ثبت شده. ساعت مصرف رو بررسی کن.','Already logged at this time. Check the dose time.'))
  if(rx.some(d=>d.id===selected)&&!confirm(t('مصرف این دارو قبلاً ثبت شده. این مصرف مربوط به نوبت جداگانه است؟','Already logged this day. Is this a separate dose?')))return
  rx.push({id:selected,time,v,unit:f.get('unit')});tab='health'
 }else if(tab==='time'){review=time;tab='health'}
 sync()
})
