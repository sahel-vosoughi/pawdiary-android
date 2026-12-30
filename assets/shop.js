'use strict'
let purchaseIndex=-1
const shopTitle=()=>t('پت‌شاپ','Pet shop')
const shopUnits=()=>t(['کیلوگرم','عدد','گرم','بسته','لیتر'],['kg','pcs','g','packs','L'])
const shopIcon=()=>'<svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M5 7h14l2 13q0 1-2 1H5q-2 0-2-1L5 7zM9 10V6a3 3 0 0 1 6 0v4M10 15l2 2 2-2"/></svg>'
const shopLink=()=>btn('shop',shopIcon()+shopTitle()+'<span>'+(en?'›':'‹')+'</span>','careLink shopLink')
function readDecimal(raw,whole=false){
 const v=raw.trim().replace(/[۰-۹٠-٩]/g,x=>x.charCodeAt(0)%16).replace(/٫/g,'.')
 if(!/^(?:[0-9]+|[0-9]{1,3}(?:[٬،, ][0-9]{3})+)(?:[.][0-9]{1,3})?$/.test(v))return NaN
 const amount=Number(v.replace(/[٬،, ]/g,''))
 return amount<=999999999999&&(!whole||Number.isInteger(amount))?amount:NaN
}
function shop(){
 const items=(cat.purchases||[]).map((p,id)=>({...p,id})).sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id)
 const total=items.reduce((sum,p)=>sum+p.cost,0)
 const rows=items.map(p=>{
  const amount=n(p.quantity)+' '+shopUnits()[p.unit]
  return '<div class="purchase">'+pair(txt(safe(p.name),dt(atDay(p.date))+' · '+amount),btn('editPurchase-'+p.id,t('ویرایش','Edit'),'note'))+
  '<b class="visitMoney">'+money(p.cost)+'</b></div>'
 }).join(sep)
 return pair(h(shopTitle()+' · '+catName()),btn('addPurchase',ic('plus',17)+t('ثبت خرید','Add purchase'),'solid'))+
 box('<small>'+t('جمع کل خریدهای پت‌شاپ','Pet shop spending · all dates')+'</small><h2 id="shopTotal">'+money(total)+'</h2><small>'+n(items.length)+t(' قلم خرید',' items logged')+'</small>','tint shopSummary')+
 box(h(t('سابقهٔ خرید','Purchase history'))+(rows||'<small>'+t('هنوز خریدی برای این گربه ثبت نشده.','No purchases logged for this cat yet.')+'</small>'))
}
function shopForm(){
 const old=cat.purchases?.[purchaseIndex]
 return box('<form id="purchaseForm" class="stack">'+
  pair(h(old?t('ویرایش خرید','Edit purchase'):t('ثبت خرید پت‌شاپ','Add purchase')),btn('shop',cancel(),'note'))+
  input(t('چی خریدی؟','What did you buy?'),'item',old?.name||'','dir="auto" required maxlength="100" placeholder="'+t('مثلاً غذای خشک','e.g. dry food')+'"')+
  '<div class="pair">'+input(t('مقدار یا تعداد','Quantity'),'qty',old?.quantity??'','required inputmode="decimal" maxlength="16"')+select(t('واحد','Unit'),'qtyUnit',shopUnits(),old?.unit??0)+'</div>'+
  input(t('مبلغ کل این قلم به تومان','Total paid for this item in toman'),'paid',old?.cost??'','required inputmode="numeric" maxlength="16"')+
  '<small>'+t('مثلاً برای ۳ پوچ، مبلغ هر ۳ تا رو با هم بنویس.','For 3 pouches, enter the total for all 3.')+'</small>'+
  dateInput(t('تاریخ خرید','Purchase date'),'purchaseDate',old?.date||day,true)+
  '<small role="alert"></small>'+save()+(old?btn('deletePurchase',t('حذف خرید','Delete purchase'),'action rose'):'')+'</form>')
}
function changePurchases(next){
 const previous=cat.purchases
 cat.purchases=next
 if(!persist()){cat.purchases=previous;return}
 purchaseIndex=-1;tab='shop';draw()
}
const countUnit=u=>u===1||u===3
function savePurchase(f){
 const name=f.get('item').trim(),date=parseDate(f.get('purchaseDate')),unit=Number(f.get('qtyUnit'))
 const cost=readDecimal(f.get('paid'),true),quantity=readDecimal(f.get('qty'))
 const warn=s=>q('#purchaseForm [role=alert]').textContent=s
 if(!name)return warn(t('نام کالا رو بنویس.','Enter an item name.'))
 if(!(quantity>0&&quantity<=9999999))return warn(t('مقدار مثبت وارد کن، مثلاً ۱٫۵ کیلوگرم.','Enter a positive quantity, e.g. 1.5 kg.'))
 if(countUnit(unit)&&!Number.isInteger(quantity))return warn(t('تعداد کالا یا بسته باید عدد صحیح باشه.','Use a whole number for pieces or packs.'))
 if(!Number.isSafeInteger(cost))return warn(t('مبلغ رو به تومان با رقم‌های کامل وارد کن.','Enter the total in whole toman.'))
 if(!date||date>today())return warn(t('تاریخ شمسی معتبر تا امروز وارد کن.','Enter a valid Solar Hijri date up to today.'))
 const next=[...(cat.purchases||[])]
 next[purchaseIndex<0?next.length:purchaseIndex]={name,quantity,unit,cost,date}
 changePurchases(next)
}
function shopAction(a){
 if(a==='shop'){purchaseIndex=-1;tab='shop'}
 else if(a==='addPurchase'||a.startsWith('editPurchase-')){
  purchaseIndex=a==='addPurchase'?-1:Number(a.split('-')[1]);tab='shopForm'
 }else if(a==='deletePurchase'){
  if(confirm(t('این خرید حذف بشه؟','Delete this purchase?')))changePurchases(cat.purchases.filter((_,i)=>i!==purchaseIndex))
  return true
 }else if(a.startsWith('expenseDay-')){
  day=a.slice(-10);bind();tab='notes'
 }else return false
 draw();return true
}
function expenseSummary(){
 const entries=Object.entries(cat.days).flatMap(([date,d])=>d.notes.filter(v=>v.type===6).map(v=>({date,v,cost:legacyCost(v)}))).reverse().sort((a,b)=>b.date.localeCompare(a.date))
 if(!entries.length)return ''
 const total=entries.reduce((sum,e)=>sum+(e.cost??0),0)
 const missing=entries.filter(e=>e.cost==null).length
 const explanation=t('فقط یادداشت‌های «هزینه» با واحد تومان یا ریال، در همهٔ روزها.','All dates. Only Expense notes in toman or rial.')
 return box(txt(t('جمع هزینه‌های دفتر روزانه','Journal expenses'),explanation)+'<h3 id="noteTotal">'+money(total)+'</h3>'+
 (missing?'<small>'+n(missing)+t(' مورد بدون مبلغ یا واحد پول مشخص در جمع نیومده.',' entries without a clear amount or currency excluded.')+'</small>':'')+
 '<details><summary>'+t('مشاهدهٔ هزینه‌ها','View expenses')+'</summary>'+
 entries.map(e=>pair(txt(safe(e.v.text),e.cost==null?(e.v.value?n(e.v.value)+' '+safe(e.v.unit):empty()):money(e.cost)),btn('expenseDay-'+e.date,dt(atDay(e.date)),'note'))).join(sep)+'</details>','journalCosts')
}
function saveJournal(f){
 const text=f.get('text').trim(),type=+f.get('type'),raw=f.get('value').trim(),value=raw?readDecimal(raw):0
 const unit=f.get('unit').trim()||(type===6&&value?t('تومان','toman'):'')
 if(!text||!Number.isFinite(value)||(raw&&value===0)){
  q('form [role=alert]').textContent=t('متن یادداشت و عدد مثبت رو بررسی کن.','Check the note and enter a positive value or leave it blank.');return
 }
 const previous=cat.days[day]
 record.notes.push({text,type,value,unit});commit()
 if(!persist()){record.notes.pop();if(!previous)delete cat.days[day];return}
 draw()
 q('.dayNotes')?.scrollIntoView({block:'nearest'})
}
root.addEventListener('change',e=>{
 if(tab==='notes'&&e.target.name==='type')q('[name=unit]').placeholder=e.target.value==='6'?t('پیش‌فرض تومان','Defaults to toman'):''
})
