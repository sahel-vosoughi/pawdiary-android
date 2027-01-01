package app.pawdiary.mobile;

import android.app.*;
import android.content.*;
import android.os.*;
import java.time.*;
import org.json.*;
import java.util.Arrays;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.io.IOException;

public class Reminder extends BroadcastReceiver {
  static final String CHANNEL="care1", FIRE="app.pawdiary.mobile.CARE";
  static SharedPreferences prefs(Context c){return c.getSharedPreferences("diary",0);}
  static PendingIntent next(Context c){
    Intent i=new Intent(c,Reminder.class).setAction(FIRE);
    return PendingIntent.getBroadcast(c,1,i,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
  }
  static final String STORE="alerts.v1", ZONE="when.zone";
  static String owner(SharedPreferences p,String name){
    if(name==null||name.isEmpty())return "";
    String salt=p.getString("salt:"+name,"");
    if(salt.isEmpty())return "";
    try{
      byte[] raw=MessageDigest.getInstance("SHA-256").digest(("alert-id:"+salt).getBytes(StandardCharsets.UTF_8));
      return java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    }catch(Exception e){throw new IllegalStateException(e);}
  }
  static String category(JSONObject event){
    String section=event.optString("section");
    String kind=event.optString("kind",section);
    boolean english="en".equals(event.optString("locale",
      event.optString("body").matches(".*[؀-ۿ].*")?"fa":"en"));
    switch(kind){
      case "feed":return english?"Meal time":"وقت غذا";
      case "weight":return english?"Weigh-in reminder":"یادآور وزن‌کشی";
      case "medicine":return english?"Medication reminder":"یادآور دارو";
      default:return english?"Care reminder":"یادآور مراقبت";
    }
  }
  static String alertBody(JSONObject event,boolean locked,boolean sameOwner){
    String body=event.optString("body");
    // Recognize already-persisted generic alerts until the user's schedule is refreshed.
    if(locked||!sameOwner||body.isEmpty()||body.equals("Open PawDiary to check your reminder.")||
      body.equals("برای دیدن یادآور، برنامه را باز کن."))return category(event);
    return body;
  }
  static String encrypted(JSONArray events,Vault vault)throws Exception{
    byte[] data=events.toString().getBytes(StandardCharsets.UTF_8);
    try{return vault.seal(Vault.ALERTS,data);}finally{Arrays.fill(data,(byte)0);}
  }
  static JSONArray readEvents(SharedPreferences p,Vault vault)throws Exception{
    if(p.contains(STORE)){
      byte[] raw=vault.open(Vault.ALERTS,p.getString(STORE,""));
      try{return new JSONArray(new String(raw,StandardCharsets.UTF_8));}finally{Arrays.fill(raw,(byte)0);}
    }
    JSONArray out=new JSONArray();
    if(!p.contains("events"))return out;
    JSONArray old=new JSONArray(p.getString("events","[]"));
    for(int i=0;i<old.length();i++){
      JSONObject e=old.getJSONObject(i);
      String id=owner(p,e.optString("owner"));
      if(id.isEmpty())continue;
      e.put("owner",id).put("title","PawDiary").put("body",category(e));
      out.put(e.put("ordinal",i));
    }
    // Only retire the legacy schedule in the same commit as the encrypted replacement.
    saveEvents(p,encrypted(out,vault));
    return out;
  }
  static JSONArray combine(JSONArray all,String owner,JSONArray incoming)throws Exception{
    if(owner.isEmpty()||incoming.length()>4096)throw new IOException();
    JSONArray next=new JSONArray();
    for(int i=0;i<all.length();i++){
      JSONObject e=all.getJSONObject(i);
      if(!owner.equals(e.optString("owner")))next.put(e);
    }
    for(int i=0;i<incoming.length();i++){
      JSONObject e=incoming.getJSONObject(i);
      int cat=e.getInt("cat");
      String time=e.getString("time"),section=e.getString("section"),slot=e.optString("slot");
      if(cat<0||cat>=256||!time.matches("([01][0-9]|2[0-3]):[0-5][0-9]")||
          !section.matches("health|weight|feed|calendar")||!slot.matches("([0-9a-f]{16}|activity[0-9]{1,6})?")||
          e.getString("title").length()>1024||e.getString("body").length()>2048)throw new IOException();
      if(!e.optString("kind","care").matches("feed|weight|medicine|care")||
         !e.optString("locale","en").matches("fa|en"))throw new IOException();
      for(String key:new String[]{"date","skip"})if(!e.optString(key).isEmpty())LocalDate.parse(e.getString(key));
      JSONObject clean=new JSONObject(e,new String[]{"section","title","body","time","date","cat","slot","skip","kind","locale"});
      next.put(clean.put("owner",owner).put("ordinal",i));
    }
    return next;
  }
  private static void saveEvents(SharedPreferences p,String ciphertext)throws IOException{
    String old=p.getString(STORE,null), legacy=p.getString("events",null);
    boolean retry=p.getBoolean("retry",false);
    if(p.edit().putString(STORE,ciphertext).remove("events").putBoolean("retry",true).commit())return;
    SharedPreferences.Editor undo=p.edit().putBoolean("retry",retry);
    if(old==null)undo.remove(STORE);else undo.putString(STORE,old);
    if(legacy!=null)undo.putString("events",legacy);
    undo.commit();
    throw new IOException();
  }
  static JSONArray update(SharedPreferences p,Vault vault,String id,JSONArray incoming,boolean[] rebuilt)throws Exception{
    JSONArray all;
    try{all=readEvents(p,vault);}
    catch(Exception failure){
      if(!p.contains(STORE))throw failure;
      // Do not rotate on provider, storage or temporary access failures.
      boolean invalidated=false;
      Throwable cause=failure;
      for(int i=0;i<8&&cause!=null;i++,cause=cause.getCause())
        if(cause instanceof android.security.keystore.KeyPermanentlyInvalidatedException)invalidated=true;
      if(!invalidated && !(failure instanceof Vault.MissingKey) &&
         !(failure instanceof javax.crypto.AEADBadTagException) &&
         !(failure instanceof IllegalArgumentException) && !(failure instanceof JSONException))throw failure;
      // The scheduler is derived data. Validate the authenticated account's projection first.
      JSONArray replacement=combine(new JSONArray(),id,incoming);
      if(invalidated)vault.delete(Vault.ALERTS);
      saveEvents(p,encrypted(replacement,vault));
      rebuilt[0]=true;
      return replacement;
    }
    JSONArray next=combine(all,id,incoming);
    if(next.toString().equals(all.toString())&&!p.getBoolean("retry",false))return null;
    saveEvents(p,encrypted(next,vault));
    return next;
  }
  static synchronized boolean forAccount(Context c,String user,String raw){
    if(user.isEmpty())return false;
    try{
      Guard.document(raw,true);
      SharedPreferences p=prefs(c);
      boolean[] rebuilt={false};
      JSONArray next=update(p,AndroidVault.INSTANCE,owner(p,user),new JSONArray(raw),rebuilt);
      if(next==null)return true;
      if(rebuilt[0]&&c instanceof Main)((Main)c).js("alarmsRebuilt()");
      schedule(c,next,System.currentTimeMillis());
      return true;
    }catch(Exception e){Diagnostics.report(c,"schedule",e);return false;}
  }
  static synchronized void refresh(Context c){
    dispatch(c,"refresh");
  }
  static long after(JSONObject item,long now,ZoneId zone)throws Exception{
    return AlarmTime.after(now,zone,item.getString("time"),item.optString("date"),item.optString("skip"));
  }
  static void schedule(Context c,JSONArray events,long now) throws Exception {
    AlarmManager am=c.getSystemService(AlarmManager.class);
    ZoneId z=ZoneId.systemDefault();
    long earliest=Long.MAX_VALUE;
    for(int i=0;i<events.length();i++)earliest=Math.min(earliest,after(events.getJSONObject(i),now,z));
    PendingIntent pi=next(c);
    SharedPreferences prefs=prefs(c);
    SharedPreferences.Editor metadata=prefs.edit().remove("due").remove("retry");
    try{
      if(earliest==Long.MAX_VALUE){
        am.cancel(pi);
        if(!metadata.remove("when").remove(ZONE).commit())throw new IOException("Alarm metadata not committed");
        return;
      }
      boolean exact=Build.VERSION.SDK_INT<31||am.canScheduleExactAlarms();
      if(exact)try{am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,earliest,pi);}
        catch(SecurityException ex){exact=false;}
      if(!exact)am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,earliest,pi);
      if(!metadata.putLong("when",earliest).putString(ZONE,z.getId()).commit())
        throw new IOException("Alarm metadata not committed");
    }catch(IOException|RuntimeException failure){
      prefs.edit().putBoolean("retry",true).apply();
      throw failure;
    }
  }
  @Override public void onReceive(Context c,Intent intent){
    final PendingResult result=goAsync();
    final String action=intent.getAction();
    new Thread(()->{
      try{dispatch(c,action);}finally{result.finish();}
    }).start();
  }
  private static void dispatch(Context c,String action){
    synchronized(Reminder.class){
      SharedPreferences p=prefs(c);
      try{
        long now=System.currentTimeMillis(),due=p.getLong("when",Long.MAX_VALUE);
        JSONArray events=readEvents(p,AndroidVault.INSTANCE);
        ZoneId zone=ZoneId.systemDefault();
        boolean canPost=Build.VERSION.SDK_INT<33||c.checkSelfPermission("android.permission.POST_NOTIFICATIONS")==0;
        if(canPost&&AlarmTime.dueForDelivery(FIRE.equals(action),"refresh".equals(action),due,now,
                p.getBoolean("retry",false),p.getString(ZONE,""),zone)){
          // An idle phone may deliver one alarm late. Include every intervening event.
          now=Math.max(now,due);
          long from=Math.max(due-1,now-86400000L);
          SavedLogin.Owner owner=null;
          boolean checked=false;
          for(int i=0;i<events.length();i++)try{
            JSONObject e=events.getJSONObject(i);
            long at=after(e,from,zone);
            if(at<=now){
              if(!checked){
                checked=true;
                if(!locked(c))
                  owner=Accounts.verifiedOwner(p,AndroidVault.INSTANCE);
              }
              show(c,e,Instant.ofEpochMilli(at).atZone(zone).toLocalDate().toString(),owner);
            }
          }catch(Exception error){Diagnostics.report(c,"notify",error);}
        }
        schedule(c,events,now);
      }catch(Exception ex){Diagnostics.report(c,"alarm",ex);p.edit().putBoolean("retry",true).apply();}
    }
  }
  private static boolean locked(Context c){
    KeyguardManager keyguard=c.getSystemService(KeyguardManager.class);
    return keyguard==null||keyguard.isDeviceLocked()||keyguard.isKeyguardLocked();
  }
  private static void show(Context c,JSONObject e,String day,SavedLogin.Owner owner) throws Exception{
    synchronized(SavedLogin.class){
      if(Build.VERSION.SDK_INT>=33&&c.checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)return;
      boolean locked=locked(c);
      boolean sameOwner=owner!=null&&owner.matches(prefs(c),e.optString("owner"));
      String title=locked||!sameOwner?"PawDiary":e.getString("title");
      String body=alertBody(e,locked,sameOwner);
      String slot=e.optString("slot");
      int id=(e.optString("owner")+":"+e.optInt("ordinal")+":"+e.optString("section")+":"+slot).hashCode();
      NotificationManager nm=c.getSystemService(NotificationManager.class);
      nm.createNotificationChannel(new NotificationChannel(CHANNEL,"PawDiary",NotificationManager.IMPORTANCE_HIGH));
      Intent target=new Intent(c,Main.class).setAction("care").putExtra("account",e.optString("owner"))
        .putExtra("cat",e.optInt("cat")).putExtra("section",e.optString("section"))
        .putExtra("slot",slot).putExtra("day",day);
      PendingIntent open=PendingIntent.getActivity(c,id,target,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
      Notification lock=new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.notice).setContentTitle("PawDiary").setContentText(category(e)).build();
      nm.notify(id,new Notification.Builder(c,CHANNEL).setSmallIcon(R.drawable.notice).setVisibility(Notification.VISIBILITY_PRIVATE)
        .setPublicVersion(lock).setContentTitle(title).setContentText(body).setStyle(new Notification.BigTextStyle().bigText(body))
        .setContentIntent(open).setAutoCancel(true).build());
    }
  }
}
