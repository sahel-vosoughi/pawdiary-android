package app.pawdiary.mobile;
import android.app.*;
import android.content.*;
import android.os.*;
import android.webkit.*;
import android.widget.*;
import android.view.*;
import android.graphics.*;
import android.net.Uri;
import android.print.*;
import android.text.*;
import java.util.Arrays;
import java.util.UUID;
import java.io.*;

public class Main extends Activity {
  WebView web;
  Accounts accounts;
  private volatile boolean loaded,closed;
  private volatile String ticket;
  private volatile String requestedUser="",pendingRoute="";
  private final DocumentSession documents=new DocumentSession();
  private boolean current(long session){
    return !closed&&accounts.active(session);
  }
  void js(String script){js(script,accounts.generation());}
  private void js(String script,long id){
    runOnUiThread(()->{
      if(!closed&&loaded&&id==accounts.generation()&&Guard.HOME.equals(web.getUrl()))web.evaluateJavascript(script,null);
    });
  }
  @Override public void onCreate(Bundle b){
    super.onCreate(b);
    PreviewPrivacy.apply(this);
    SharedPreferences storage=Reminder.prefs(this);
    int boot=-1;
    try{boot=android.provider.Settings.Global.getInt(getContentResolver(),android.provider.Settings.Global.BOOT_COUNT,-1);}
    catch(SecurityException e){Diagnostics.report(this,"boot-count",e);}
    accounts=new Accounts(storage,AndroidVault.INSTANCE,new Throttle(storage,boot,SystemClock::elapsedRealtime));
    new Thread(()->Reminder.refresh(getApplicationContext())).start();
    web=new WebView(this);
    FrameLayout holder=new FrameLayout(this);
    holder.setBackgroundColor(Color.rgb(104,62,162));
    holder.addView(web);
    if(Build.VERSION.SDK_INT>=35){
      holder.setOnApplyWindowInsetsListener((v,in)->{
        android.graphics.Insets a=in.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
        v.setPadding(a.left,a.top,a.right,a.bottom);return WindowInsets.CONSUMED;
      });
    }
    setContentView(holder);
    DiaryWebView.configure(web,new DiaryWebView.Lifecycle(){
      public void starting(WebView view,String url){
        loaded=false;ticket=null;
        if(!Guard.HOME.equals(url)){view.stopLoading();finish();}
      }
      public void finished(WebView view,String url){
        if(!closed&&!loaded&&Guard.HOME.equals(url)&&url.equals(view.getUrl())){
          ticket=UUID.randomUUID().toString();loaded=true;
          view.postWebMessage(new WebMessage(ticket),Uri.parse("https://appassets.androidplatform.net"));
          route();
        }
      }
      public void rendererLost(){
        loaded=false;ticket=null;
        finish();
      }
    });
    web.addJavascriptInterface(new Bridge(),"NativeDiary");
    web.loadUrl(Guard.HOME);
  }
  void route(){
    Intent i=getIntent();if(!loaded||!"care".equals(i.getAction()))return;
    i.setAction(null);
    String page=i.getStringExtra("section"),uid=i.getStringExtra("account");
    int cat=i.getIntExtra("cat",-1);
    if(cat<0||cat>=256||uid==null||!uid.matches("[A-Za-z0-9_-]{43}"))return;
    requestedUser=uid;
    pendingRoute="openCare("+cat+",'"+("weight".equals(page)?"weight":"health")+"')";
    String slot=i.getStringExtra("slot"), date=i.getStringExtra("day");
    if(date!=null&&date.matches("[0-9]{4}-[0-9]{2}-[0-9]{2}")){
      try{
        java.time.LocalDate.parse(date);
        if("calendar".equals(page))pendingRoute="openMonth("+cat+",'"+date+"')";
        if("feed".equals(page)&&slot!=null&&slot.matches("[a-f0-9]{16}"))
          pendingRoute="openFeeding("+cat+",'"+slot+"','"+date+"')";
      }catch(java.time.format.DateTimeParseException e){Diagnostics.report(this,"route",e);}
    }
    deliverRoute();
  }
  void deliverRoute(){
    String user=accounts.current();
    if(pendingRoute.isEmpty()||user.isEmpty())return;
    if(Reminder.owner(Reminder.prefs(this),user).equals(requestedUser)){
      js(pendingRoute);pendingRoute="";
    }else js("note(t('برای این یادآور وارد حساب مربوطه شو.','Sign in to the account that owns this reminder.'))");
  }
  @Override protected void onNewIntent(Intent i){super.onNewIntent(i);setIntent(i);route();}
  @Override protected void onResume(){
    super.onResume();
    if(loaded&&!accounts.current().isEmpty()&&!accounts.awake()){
      accounts.release();documents.clear();clearNotifications();
      js("cleanState();loggedIn=false;register=false;authScreen()");
    }else if(loaded)js("refreshDay()");
  }
  @Override protected void onStop(){accounts.park();super.onStop();}
  @Override protected void onDestroy(){
    closed=true;loaded=false;ticket=null;documents.clear();accounts.release();
    web.removeJavascriptInterface("NativeDiary");
    ((ViewGroup)web.getParent()).removeView(web);web.destroy();
    super.onDestroy();
  }
  @Override public void onBackPressed(){web.evaluateJavascript("goBack()",v->{if(!"true".equals(v))finish();});}
  private void clearNotifications(){getSystemService(NotificationManager.class).cancelAll();}
  private void pick(Intent intent,int kind,long generation,byte[] bytes){
    runOnUiThread(()->{
      if(!current(generation)){
        if(bytes!=null)Arrays.fill(bytes,(byte)0);
        return;
      }
      DocumentSession.Request request=documents.begin(kind,generation,bytes,intent.getBooleanExtra("locale.en",false));
      if(request==null){
        if(bytes!=null)Arrays.fill(bytes,(byte)0);
        if(kind==DocumentSession.GALLERY||kind==DocumentSession.PHOTO)js("imageCancelled()",generation);
        js("fileError()",generation);
        return;
      }
      try{startActivityForResult(intent,request.code);}
      catch(Exception e){
        DocumentSession.Request failed=documents.complete(request.code);
        if(failed!=null)failed.clear();
        if(kind==DocumentSession.GALLERY||kind==DocumentSession.PHOTO)js("imageCancelled()",generation);
        Diagnostics.report(this,"picker",e);
        js("fileError()",generation);
      }
    });
  }
  private void requestExact(){
    if(Build.VERSION.SDK_INT>=31&&!getSystemService(AlarmManager.class).canScheduleExactAlarms())runOnUiThread(()->{
      try{startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));}
      catch(Exception e){js("note(t('تنظیمات هشدارها را در اندروید باز کن.','Open Android alarm settings.'))");}
    });
  }
  private void request(){
    runOnUiThread(()->{
      try{
        if(Build.VERSION.SDK_INT>=33&&checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
          requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},4);
        else startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE,getPackageName()));
      }catch(Exception e){Diagnostics.report(this,"notification-settings",e);js("alarmError()");}
    });
  }
  final class Bridge{
    private boolean ok(String cap){return !closed&&loaded&&cap!=null&&cap.equals(ticket);}
    @JavascriptInterface public String authenticate(String cap,String name,String secret,boolean signup){
      if(!ok(cap))return "error";
      String result=accounts.authenticate(name,secret,signup);
      if("ok".equals(result)){documents.clear();clearNotifications();}
      return result;
    }
    @JavascriptInterface public boolean write(String cap,String contents){
      if(!ok(cap)||accounts.current().isEmpty()||!Guard.fits(contents,Backup.MAX)||!contents.startsWith("{")||!contents.endsWith("}"))return false;
      if(contents.equals(accounts.read()))return true;
      try{Guard.document(contents,false);}
      catch(Exception|OutOfMemoryError e){Diagnostics.report(Main.this,"write",e);return false;}
      return accounts.write(contents);
    }
    @JavascriptInterface public boolean schedule(String cap,String events){
      return ok(cap)&&Reminder.forAccount(Main.this,accounts.current(),events);
    }
    @JavascriptInterface public String query(String cap,String method){
      if(!ok(cap)||method==null||method.length()>24)return "";
      SharedPreferences p=Reminder.prefs(Main.this);
      switch(method){
        case "configured":return Boolean.toString(p.getBoolean("configured",false));
        case "legacy":return Boolean.toString(!p.getString("data","").isEmpty());
        case "account":
          if(!accounts.resume()&&accounts.current().isEmpty())clearNotifications();
          return accounts.current();
        case "wait":return String.valueOf(accounts.retrySeconds());
      }
      if(accounts.current().isEmpty())return "";
      switch(method){
        case "recentsSupported":return Boolean.toString(PreviewPrivacy.supported());
        case "recentsHidden":return Boolean.toString(PreviewPrivacy.hidden(Main.this));
        case "snapshot":return Boolean.toString(accounts.hasSnapshot());
        case "read":return accounts.read();
        case "remembered":return Boolean.toString(accounts.remembered());
        case "restore":return documents.take(accounts.generation());
        case "exact":return Boolean.toString(Build.VERSION.SDK_INT<31||getSystemService(AlarmManager.class).canScheduleExactAlarms());
        case "allowed":
          NotificationManager nm=getSystemService(NotificationManager.class);
          NotificationChannel ch=nm.getNotificationChannel(Reminder.CHANNEL);
          return Boolean.toString(nm.areNotificationsEnabled()&&(ch==null||ch.getImportance()!=NotificationManager.IMPORTANCE_NONE));
        default:return "";
      }
    }
    @JavascriptInterface public boolean action(String cap,String method,boolean en){
      if(!ok(cap)||method==null||method.length()>24||accounts.current().isEmpty())return false;
      long session=accounts.generation();
      switch(method){
        case "opened":runOnUiThread(()->deliverRoute());break;
        case "logout":
          boolean removed=accounts.logout();
          documents.clear();clearNotifications();
          return removed;
        case "privateRecents":case "visibleRecents":
          if(!PreviewPrivacy.save(Main.this,"privateRecents".equals(method)))return false;
          runOnUiThread(()->{if(!closed)PreviewPrivacy.apply(Main.this);});
          return true;
        case "requestExact":requestExact();break;
        case "request":request();break;
        case "photo":pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"),DocumentSession.PHOTO,session,null);break;
        case "galleryPhoto":pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"),DocumentSession.GALLERY,session,null);break;
        case "exportSnapshot":runOnUiThread(()->password(null,en,session,true));break;
        case "discardSnapshot":return accounts.discardSnapshot();
        case "exportData":runOnUiThread(()->password(null,en,session,false));break;
        case "importData":pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*").putExtra("locale.en",en),DocumentSession.IMPORT,session,null);break;
        case "print":runOnUiThread(()->{if(current(session))getSystemService(PrintManager.class).print("PawDiary",web.createPrintDocumentAdapter("PawDiary"),null);});break;
        default:return false;
      }
      return true;
    }
  }
  @Override public void onRequestPermissionsResult(int code,String[] names,int[] status){
    super.onRequestPermissionsResult(code,names,status);
    if(code==4&&(status.length==0||status[0]!=0))js("alarmError()");
    js("refreshDay()");
  }
  private EditText passwordField(String hint){
    EditText f=new EditText(this);
    f.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);
    f.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
    f.setFilters(new InputFilter[]{new InputFilter.LengthFilter(128)});
    f.setHint(hint);f.setSaveEnabled(false);f.setSingleLine(true);return f;
  }
  private void password(byte[] file,boolean en,long id,boolean snapshot){
    if(!current(id)){
      if(file!=null)Arrays.fill(file,(byte)0);
      return;
    }
    boolean export=file==null;
    LinearLayout group=new LinearLayout(this);group.setOrientation(LinearLayout.VERTICAL);
    group.setLayoutDirection(en?View.LAYOUT_DIRECTION_LTR:View.LAYOUT_DIRECTION_RTL);
    int pad=(int)(22*getResources().getDisplayMetrics().density);group.setPadding(pad,0,pad,0);
    EditText a=passwordField(en?"Backup password":"رمز پشتیبان"),b=passwordField(en?"Repeat password":"تکرار رمز");
    group.addView(a);if(export)group.addView(b);
    AlertDialog dialog=new AlertDialog.Builder(this)
      .setTitle(en?"Encrypted backup":"پشتیبان رمزگذاری‌شده")
      .setMessage(export?(en?"Choose a separate password (10–128 characters). Keep it safe. It cannot be recovered.":"رمز جداگانه‌ای با ۱۰ تا ۱۲۸ نویسه انتخاب کن. بدون این رمز بازیابی فایل ممکن نیست."):(en?"Enter the password used to export this file.":"رمز زمان ساخت این فایل رو وارد کن."))
      .setView(group).setNegativeButton(en?"Cancel":"انصراف",null).setPositiveButton(en?"Continue":"ادامه",null).create();
    // Transfer the imported buffer to the worker only after the password dialog is accepted.
    final boolean[] accepted={false};
    dialog.setOnDismissListener(d->{
      a.getText().clear();b.getText().clear();
      if(!accepted[0]&&file!=null)Arrays.fill(file,(byte)0);
    });

    dialog.show();
    dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
      if(!current(id)){dialog.dismiss();return;}
      if(a.length()<10){a.setError(en?"Use at least 10 characters":"حداقل ۱۰ نویسه وارد کن");return;}
      if(export&&!TextUtils.equals(a.getText(),b.getText())){b.setError(en?"Passwords differ":"رمزها یکسان نیستند");return;}
      char[] pass=new char[a.length()];a.getText().getChars(0,a.length(),pass,0);
      accepted[0]=true;dialog.dismiss();js("backupBusy()",id);
      new Thread(()->{
        try{
          if(!current(id))return;
          if(export){
            String raw=snapshot?accounts.snapshot():accounts.read();
            Guard.document(raw,false);
            byte[] data=Backup.encrypt(raw,pass);
            pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
              .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,(snapshot?"PawDiary-before-06-":"PawDiary-")+java.time.LocalDate.now()+".pawbackup"),DocumentSession.EXPORT,id,data);
          }else stage(Backup.decrypt(file,pass),false,id);
        }catch(Exception|OutOfMemoryError e){
          Diagnostics.report(this,"backup",e);
          if(current(id))js(export?"fileError()":"backupInvalid()",id);
        }finally{
          Arrays.fill(pass,'\0');
          if(file!=null)Arrays.fill(file,(byte)0);
        }
      }).start();
    });
  }
  private void stage(String raw,boolean legacy,long id)throws Exception{
    if(legacy&&raw.startsWith("\uFEFF"))raw=raw.substring(1);
    Guard.document(raw,false);
    final String validated=raw;
    runOnUiThread(()->{
      if(!current(id))return;
      if(documents.stage(id,validated))js("receiveBackup("+legacy+")",id);
      else js("fileError()",id);
    });
  }
  @Override protected void onActivityResult(int code,int result,Intent intent){
    super.onActivityResult(code,result,intent);
    DocumentSession.Request request=documents.complete(code);
    if(request==null)return;
    long generation=request.generation;
    int kind=request.kind;
    if(!current(generation)){request.clear();return;}
    if(result!=RESULT_OK||intent==null||intent.getData()==null){
      request.clear();
      if(kind==DocumentSession.GALLERY||kind==DocumentSession.PHOTO)js("imageCancelled()",generation);
      return;
    }
    Uri uri=intent.getData();
    if(!"content".equals(uri.getScheme())){
      request.clear();
      if(kind==DocumentSession.GALLERY||kind==DocumentSession.PHOTO)js("imageCancelled()",generation);
      js("fileError()",generation);
      return;
    }
    new Thread(()->{
      try{
        if(!current(generation))return;
        ContentResolver resolver=getContentResolver();
        if(kind==DocumentSession.PHOTO||kind==DocumentSession.GALLERY){
          byte[] jpeg=DocumentImages.readJpeg(resolver,uri);
          try{
            String base=java.util.Base64.getEncoder().encodeToString(jpeg);
            if(current(generation))js((kind==DocumentSession.GALLERY?"saveGalleryPhoto('":"savePhoto('")+base+"')",generation);
          }finally{Arrays.fill(jpeg,(byte)0);}
        }else if(kind==DocumentSession.EXPORT){
          if(request.bytes==null)throw new IOException();
          try(OutputStream out=resolver.openOutputStream(uri,"wt")){
            if(out==null)throw new IOException();
            out.write(request.bytes);
          }
          js("fileDone()",generation);
        }else if(kind==DocumentSession.IMPORT){
          byte[] bytes;
          try(InputStream in=resolver.openInputStream(uri)){bytes=Backup.read(in,Backup.FILE_MAX);}
          boolean handedOff=false;
          try{
            if(Backup.encrypted(bytes)){
              runOnUiThread(()->password(bytes,request.english,generation,false));
              handedOff=true;
            }else stage(Backup.utf8(bytes),true,generation);
          }finally{if(!handedOff)Arrays.fill(bytes,(byte)0);}
        }
      }catch(Exception|OutOfMemoryError e){
        if(current(generation)){
          Diagnostics.report(this,"document",e);
          if(kind==DocumentSession.GALLERY||kind==DocumentSession.PHOTO)js("imageCancelled()",generation);
          String error=kind==DocumentSession.IMPORT?"backupInvalid()":
            kind==DocumentSession.EXPORT?"fileError()":"photoError()";
          js(error,generation);
        }
      }finally{request.clear();}
    }).start();
  }
}
