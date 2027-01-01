'use strict'

const GALLERY_LIMIT=24
const galleryItems=()=>cat.gallery||[]
const isGalleryPhoto=data=>typeof data==='string'&&data.length>=8&&data.length<=1400000&&
 data.length%4===0&&/^\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(data)
let imageRequest=null, galleryIndex=0

function profile(){
 const hasNickname=cat.nick&&cat.nick!==cat.name
 const menuLabel=t('منوی پروفایل','Profile menu')
 return box(
  '<div class="profile-hero-controls">'+btn('profileMenu',ic('menu'), 'profile-control','aria-label="'+menuLabel+'"')+
  btn('setup',t('ویرایش','Edit'),'profile-control')+'</div>'+
  '<div class="profile-portrait">'+photo(true)+'</div>'+
  '<h2>'+catName()+'</h2>'+
  (hasNickname?'<p>'+safe(cat.name)+'</p>':'')+
  (cat.born?ageInfo():'')+
  btn('photo',t('تغییر عکس پروفایل','Change profile photo'),'profile-photo-action'), 'profile-hero'
 )+
 box(pair(h(t('گالری','Gallery')),btn('gallery',t('همهٔ عکس‌ها','View gallery'),'note'))+
  (galleryItems().length?galleryTiles(galleryItems().slice(-3).reverse()):'<small>'+t('هنوز عکسی در گالری نیست.','Your gallery is empty.')+'</small>')+
  btn('galleryAdd',ic('plus',18)+t('افزودن عکس','Add photo'),'action gallery-add'), 'profile-gallery'
 )+
 box('<details class="cat-id"><summary>'+t('شناسنامه','Cat details')+'</summary>'+
  txt(t('نام کامل','Full name'),safe(cat.name))+
  txt(t('مراقب','Caregiver'),safe(cat.owner))+
  (cat.born?txt(t('تاریخ تولد','Date of birth'),dt(atDay(cat.born))):'')+
  (cat.breed?txt(t('نژاد','Breed'),safe(cat.breed)):'')+
  txt(t('جنسیت','Sex'),sexList()[cat.sex])+
  (cat.color?txt(t('رنگ','Colour'),safe(cat.color)):'')+
  txt(t('وضعیت عقیم‌سازی','Neutering'),cat.fixed?t('عقیم‌شده','Neutered'):t('عقیم‌نشده','Not neutered'))+
  (cat.chip?txt(t('شمارهٔ میکروچیپ','Microchip number'),safe(cat.chip)):'')+
  (cat.medical?txt(t('سابقهٔ پزشکی','Medical notes'),safe(cat.medical)):'')+
  '</details>')
}

function recentsSetting(){
 if(!Diary.recentsSupported?.())return ''
 const hidden=Diary.recentsHidden()
 return btn('toggleRecents',t('پنهان کردن پیش‌نمایش','Hide preview in Recents'),'profile-menu-row',
  'aria-pressed="'+hidden+'"')+
  '<small>'+t('فقط پیش‌نمایش در برنامه‌های اخیر پنهان می‌شه. اسکرین‌شات همچنان فعاله.','Only the Recents preview is hidden. Screenshots are still available.')+'</small>'
}

function profileMenu(){
 return box(pair(h(t('منوی پروفایل','Profile menu')),btn('profile',t('بستن','Close'),'note'))+
  h(t('گربه‌های من','My cats'))+
  db.cats.map((c,i)=>btn('cat'+i,(i===db.index?'✓ ':'')+safe(c.nick||c.name),'profile-menu-row')).join('')+
  btn('addcat',ic('plus',18)+t('گربهٔ جدید','Add cat'),'profile-menu-row'))+
 box(h(t('تنظیمات','Settings'))+
  recentsSetting()+
  btn('alarms',ic('bell',18)+t('یادآورها','Reminders'),'profile-menu-row')+
  btn('lang',t('English','فارسی'),'profile-menu-row')+
  btn('calendar',greg?t('نمایش شمسی','Show Solar Hijri'):t('نمایش میلادی','Show Gregorian'),'profile-menu-row')+
  btn('dark',db.dark?t('تم روشن','Light theme'):t('تم تیره','Dark theme'),'profile-menu-row')+
  btn('stats',t('گزارش و نمودار','Reports'),'profile-menu-row')+
  (cat.photo?btn('clearphoto',t('حذف عکس پروفایل','Remove profile photo'),'profile-menu-row'):'')
 )+
 box(h(t('پشتیبان محلی','Local backup'))+
  '<small>'+t('پشتیبان با رمز جداگانه ذخیره می‌شه و گالری هم داخلشه.','Backups include the gallery and use a separate password.')+'</small>'+
  '<div class="pair">'+btn('export',t('ذخیرهٔ فایل','Export file'))+btn('import',t('بازیابی','Restore'))+'</div>'+
  (Diary.snapshot?.()?'<details><summary>'+t('نسخهٔ پیش از ارتقا','Pre-upgrade copy')+'</summary>'+
   btn('exportSnapshot',t('ذخیرهٔ کپی قدیمی','Export older copy'))+
   btn('discardSnapshot',t('حذف کپی قدیمی','Discard older copy'),'note')+'</details>':'')
 )+
 box(pair(txt(t('حساب کاربری','Account'),safe(Diary.account())),btn('logout',t('خروج','Sign out'),'action rose'))+
  '<small>'+(Diary.remembered?.()?t('روی این دستگاه وارد می‌مانی.','You stay signed in on this device.'):t('حفظ ورود روی این دستگاه در دسترس نیست.','Persistent sign-in is unavailable on this device.'))+'</small>')
}

function galleryTiles(items){
 return '<div class="gallery-grid">'+items.map((item,pos)=>{
  const index=galleryItems().length-pos-1
  const label=item.caption||t('عکس ','Photo ')+n(index+1)
  return btn('galleryOpen'+index,'<span class="gallery-thumb" data-slot="'+index+'"></span>', 'gallery-tile','aria-label="'+safe(label)+'"')
 }).join('')+'</div>'
}

function gallery(){
 const items=galleryItems()
 return box(pair(h(t('گالری','Gallery')),btn('profile',t('بازگشت','Back'),'note'))+
  (items.length?galleryTiles(items.slice().reverse()):'<small>'+t('عکس‌ها رو از گوشی انتخاب کن تا اینجا دیده بشن.','Choose photos from your phone to fill the gallery.')+'</small>')+
  '<small>'+n(items.length)+' / '+n(GALLERY_LIMIT)+'</small>'+
  btn('galleryAdd',ic('plus',18)+t('افزودن عکس','Add photo'),'solid gallery-add'))
}

function galleryPhoto(){
 const item=galleryItems()[galleryIndex]
 if(!item)return gallery()
 return box(pair(h(t('عکس گالری','Gallery photo')),btn('gallery',t('بازگشت','Back'),'note'))+
  '<div class="gallery-preview" data-slot="'+galleryIndex+'" role="img" aria-label="'+safe(item.caption||t('عکس گالری','Gallery photo'))+'"></div>'+
  '<small>'+dt(atDay(item.date))+'</small>'+
  '<form class="stack">'+textField(t('توضیح عکس','Caption'),'caption',item.caption)+save()+'</form>'+
  btn('galleryDelete',t('حذف عکس','Delete photo'),'note'))
}

function paintProfileImages(){
 const portrait=q('.profile-portrait .bigphoto')
 if(portrait&&!cat?.photo)renderMarkup(portrait,ic('cat',54))
 for(const node of root.querySelectorAll('.gallery-thumb,.gallery-preview')){
  const data=galleryItems()[Number(node.dataset.slot)]?.photo
  if(isGalleryPhoto(data))node.style.backgroundImage='url(data:image/jpeg;base64,'+data+')'
 }
}

function imageCancelled(){imageRequest=null}
function requestImage(kind){
 if(imageRequest)return
 imageRequest={kind,target:cat}
 const requested=kind==='gallery'?Diary.galleryPhoto?.():Diary.photo?.()
 if(!requested){imageCancelled();photoError()}
}
function imageTarget(kind,base){
 if(imageRequest?.kind!==kind)return null
 const {target}=imageRequest
 imageCancelled()
 return db.cats.includes(target)&&isGalleryPhoto(base)?target:null
}
function savePhoto(base){
 const target=imageTarget('profile',base)
 if(target){
  target.photo=base
  sync()
 }
}
function saveGalleryPhoto(base){
 const target=imageTarget('gallery',base)
 if(!target)return
 const items=target.gallery||(target.gallery=[])
 if(items.length>=GALLERY_LIMIT)return galleryFull()
 items.push({date:today(),caption:'',photo:base})
 // Use the same encrypted diary transaction as every other entry.
 const raw=JSON.stringify(db)
 if(raw.length>12000000||new TextEncoder().encode(raw).length>12000000){
  items.pop();galleryFull();return
 }
 sync()
}
function galleryFull(){
 note(t('گالری به حد ذخیره‌سازی رسیده. اول یکی از عکس‌های گالری رو حذف کن.','Gallery storage limit reached. Remove a gallery photo first.'))
}

function profileAction(action){
 if(action==='toggleRecents'){
  const changed=Diary.recentsHidden?.()?Diary.visibleRecents?.():Diary.privateRecents?.()
  if(changed){
   const scroll=q('.live').scrollTop
   draw()
   q('.live').scrollTop=scroll
   q('[data-do=toggleRecents]')?.focus({preventScroll:true})
  }else note(t('تنظیم حریم خصوصی ذخیره نشد.','The privacy setting could not be saved.'))
  return true
 }
 if(action==='photo'){requestImage('profile');return true}
 if(action==='galleryAdd'){
  if(galleryItems().length>=GALLERY_LIMIT){galleryFull();return true}
  requestImage('gallery')
  return true
 }
 if(/^galleryOpen[0-9]+$/.test(action)){
  const index=Number(action.slice(11))
  if(galleryItems()[index]){galleryIndex=index;tab='galleryPhoto';draw()}
  return true
 }
 if(action==='galleryDelete'){
  if(galleryItems()[galleryIndex]&&confirm(t('این عکس از گالری حذف بشه؟','Delete this gallery photo?'))){
   galleryItems().splice(galleryIndex,1);tab='gallery';sync()
  }
  return true
 }
 if(['profile','profileMenu','gallery'].includes(action)){tab=action;draw();return true}
 return false
}
