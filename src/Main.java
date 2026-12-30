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
  private volatile String requestedUser="",pendingRoute="",restored;
  private volatile byte[] pending;
  private volatile long picker=-1;
  private volatile boolean english;
  private boolean current(long session){
    return !closed&&accounts.generation()==session&&!accounts.current().isEmpty();
  }
  void js(String script){
    long id=accounts.generation();
    runOnUiThread(()->{
      if(!closed&&loaded&&id==accounts.generation()&&Guard.HOME.equals(web.getUrl()))web.evaluateJavascript(script,null);
    });
  }
  @Override public void onCreate(Bundle b){
    super.onCreate(b);
    // Hide the system task thumbnail independently of user-initiated screenshots.
    if(Build.VERSION.SDK_INT>=33)setRecentsScreenshotEnabled(false);
    SharedPreferences storage=Reminder.prefs(this);
    int boot=-1;
    try{boot=android.provider.Settings.Global.getInt(getContentResolver(),android.provider.Settings.Global.BOOT_COUNT,-1);}
    catch(SecurityException e){Diagnostics.report(this,"boot-count",e);}
    accounts=new Accounts(storage,AndroidVault.INSTANCE,new Throttle(storage,boot,SystemClock::elapsedRealtime));
    new Thread(()->Reminder.refresh(getApplicationContext())).start();
    WebView.setWebContentsDebuggingEnabled(false);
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
    WebSettings w=web.getSettings();
    w.setJavaScriptEnabled(true);
    w.setAllowFileAccess(false);w.setAllowContentAccess(false);
    w.setAllowFileAccessFromFileURLs(false);w.setAllowUniversalAccessFromFileURLs(false);
    w.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    w.setSupportMultipleWindows(false);w.setJavaScriptCanOpenWindowsAutomatically(false);
    w.setGeolocationEnabled(false);w.setDomStorageEnabled(false);w.setCacheMode(WebSettings.LOAD_NO_CACHE);
    web.setWebViewClient(new WebViewClient(){
      @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
        String url=request.getUrl().toString(),mime=Guard.mime(url,request.isForMainFrame(),request.getMethod());
        if(mime!=null)try{
          WebResourceResponse response=new WebResourceResponse(mime,mime.equals("font/ttf")?null:"UTF-8",getAssets().open(url.substring(Guard.BASE.length())));
          java.util.Map<String,String> headers=new java.util.HashMap<>();
          headers.put("X-Content-Type-Options","nosniff");
          headers.put("Cache-Control","no-store");
          headers.put("Content-Security-Policy","frame-ancestors 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'");
          response.setResponseHeaders(headers);
          return response;
        }catch(IOException e){Diagnostics.report(Main.this,"asset",e);}
        return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",null,new ByteArrayInputStream(new byte[0]));
      }
      @Override public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
      @Override public boolean shouldOverrideUrlLoading(WebView w,String url){return true;}
      @Override public void onPageStarted(WebView w,String url,Bitmap icon){
        loaded=false;ticket=null;
        if(!Guard.HOME.equals(url)){w.stopLoading();finish();}
      }
      @Override public void onPageFinished(WebView w,String url){
        // Only the exact local main document receives the per-document capability.
        if(!closed&&!loaded&&Guard.HOME.equals(url)&&url.equals(w.getUrl())){
          ticket=UUID.randomUUID().toString();loaded=true;
          w.postWebMessage(new WebMessage(ticket),Uri.parse("https://appassets.androidplatform.net"));
          route();
        }
      }
    });
    web.setWebChromeClient(new WebChromeClient());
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
      accounts.release();clearFiles();js("cleanState();loggedIn=false;register=false;authScreen()");
    }else if(loaded)js("refreshDay()");
  }
  @Override protected void onStop(){accounts.park();super.onStop();}
  @Override protected void onDestroy(){
    closed=true;loaded=false;ticket=null;clearFiles();accounts.release();
    web.removeJavascriptInterface("NativeDiary");
    ((ViewGroup)web.getParent()).removeView(web);web.destroy();
    super.onDestroy();
  }
  @Override public void onBackPressed(){web.evaluateJavascript("goBack()",v->{if(!"true".equals(v))finish();});}
  private void clearFiles(){pending=null;picker=-1;restored=null;}
  void pick(Intent i,int what,long session){
    runOnUiThread(()->{
      if(!current(session)||picker!=-1)return;
      picker=session;
      try{startActivityForResult(i,what);}catch(Exception e){clearFiles();error("picker",e);}
    });
  }
  private void error(String stage,Throwable e){Diagnostics.report(this,stage,e);js("fileError()");}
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
      return accounts.authenticate(name,secret,signup);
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
        case "account":accounts.resume();return accounts.current();
        case "wait":return String.valueOf(accounts.retrySeconds());
      }
      if(accounts.current().isEmpty())return "";
      switch(method){
        case "snapshot":return Boolean.toString(accounts.hasSnapshot());
        case "read":return accounts.read();
        case "remembered":return Boolean.toString(accounts.remembered());
        case "restore":String raw=restored;restored=null;return raw;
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
          clearFiles();
          boolean removed=accounts.logout();
          getSystemService(NotificationManager.class).cancelAll();
          return removed;
        case "requestExact":requestExact();break;
        case "request":request();break;
        case "photo":pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"),10,session);break;
        case "exportSnapshot":runOnUiThread(()->password(null,en,session,true));break;
        case "discardSnapshot":return accounts.discardSnapshot();
        case "exportData":runOnUiThread(()->password(null,en,session,false));break;
        case "importData":english=en;pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),12,session);break;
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
    if(!current(id))return;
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
    dialog.setOnDismissListener(d->{a.getText().clear();b.getText().clear();});

    dialog.show();
    dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
      if(!current(id)){dialog.dismiss();return;}
      if(a.length()<10){a.setError(en?"Use at least 10 characters":"حداقل ۱۰ نویسه وارد کن");return;}
      if(export&&!TextUtils.equals(a.getText(),b.getText())){b.setError(en?"Passwords differ":"رمزها یکسان نیستند");return;}
      char[] pass=new char[a.length()];a.getText().getChars(0,a.length(),pass,0);
      dialog.dismiss();js("backupBusy()");
      new Thread(()->{
        try{
          if(!current(id))return;
          if(export){
            String raw=snapshot?accounts.snapshot():accounts.read();
            Guard.document(raw,false);
            byte[] data=Backup.encrypt(raw,pass);
            if(!current(id))return;
            pending=data;
            pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
              .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,(snapshot?"PawDiary-before-06-":"PawDiary-")+java.time.LocalDate.now()+".pawbackup"),11,id);
          }else stage(Backup.decrypt(file,pass),false,id);
        }catch(Exception|OutOfMemoryError e){
          Diagnostics.report(this,"backup",e);
          if(current(id))js(export?"fileError()":"backupInvalid()");
        }finally{Arrays.fill(pass,'\0');}
      }).start();
    });
  }
  private void stage(String raw,boolean legacy,long id)throws Exception{
    if(legacy&&raw.startsWith("\uFEFF"))raw=raw.substring(1);
    Guard.document(raw,false);
    if(!current(id))return;
    restored=raw;
    js("receiveBackup("+legacy+")");
  }
  private byte[] image(Uri uri)throws Exception{
    byte[] data;
    try(InputStream in=getContentResolver().openInputStream(uri)){data=Backup.read(in,16000000);}
    Bitmap bmp;
    if(Build.VERSION.SDK_INT>=28){
      bmp=ImageDecoder.decodeBitmap(ImageDecoder.createSource(java.nio.ByteBuffer.wrap(data)),(dec,info,src)->{
        int w=info.getSize().getWidth(),h=info.getSize().getHeight();
        if(!Guard.dimensions(w,h)||info.isAnimated())throw new IllegalArgumentException();
        dec.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
        dec.setTargetSampleSize(Math.max(1,(Math.max(w,h)+719)/720));
      });
    }else{
      BitmapFactory.Options opts=new BitmapFactory.Options();
      opts.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(data,0,data.length,opts);
      if(!Guard.dimensions(opts.outWidth,opts.outHeight))throw new IOException();
      int high=Math.max(opts.outWidth,opts.outHeight);
      opts.inSampleSize=1;while(high/opts.inSampleSize>720)opts.inSampleSize*=2;
      opts.inJustDecodeBounds=false;
      bmp=BitmapFactory.decodeByteArray(data,0,data.length,opts);
    }
    if(bmp==null)throw new IOException();
    try{
      ByteArrayOutputStream out=new ByteArrayOutputStream();
      if(bmp.getWidth()>1440||bmp.getHeight()>1440||!bmp.compress(Bitmap.CompressFormat.JPEG,82,out)||out.size()>1000000)throw new IOException();
      return out.toByteArray();
    }finally{bmp.recycle();}
  }
  @Override protected void onActivityResult(int code,int result,Intent i){
    super.onActivityResult(code,result,i);
    long id=picker;picker=-1;
    byte[] data=pending;pending=null;
    if(!current(id)||result!=RESULT_OK||i==null||i.getData()==null)return;
    Uri uri=i.getData();
    if(!"content".equals(uri.getScheme())){js("fileError()");return;}
    new Thread(()->{
      try{
        ContentResolver cr=getContentResolver();
        if(code==10){
          String base=java.util.Base64.getEncoder().encodeToString(image(uri));
          if(current(id))js("savePhoto('"+base+"')");
        }else if(code==11){
          if(data==null||!current(id))return;
          try(OutputStream out=cr.openOutputStream(uri,"wt")){out.write(data);out.flush();}
          if(current(id))js("fileDone()");
        }else if(code==12){
          byte[] bytes;
          try(InputStream in=cr.openInputStream(uri)){bytes=Backup.read(in,Backup.FILE_MAX);}
          if(Backup.encrypted(bytes))runOnUiThread(()->password(bytes,english,id,false));
          else try{stage(Backup.utf8(bytes),true,id);}finally{Arrays.fill(bytes,(byte)0);}
        }
      }catch(Exception|OutOfMemoryError e){
        if(current(id)){
          Diagnostics.report(this,"document",e);
          js(code==10?"photoError()":code==12?"backupInvalid()":"fileError()");
        }
      }
    }).start();
  }
}
