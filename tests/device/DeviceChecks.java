package app.pawdiary.checks;

import android.app.Activity;
import android.app.Instrumentation;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import java.security.KeyStore;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.util.Arrays;
import javax.crypto.AEADBadTagException;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONObject;
import org.json.JSONTokener;

public final class DeviceChecks extends Instrumentation {
    private static final String APP="app.pawdiary.mobile";
    private static final String ALPHA="qa-alpha", BETA="qa-beta", PASSWORD="device-fixture-only";
    private Bundle arguments;
    private Activity activity;
    private WebView web;

    @Override public void onCreate(Bundle args){super.onCreate(args);arguments=args;start();}
    @Override public void onStart(){
        super.onStart();
        Bundle out=new Bundle();
        String phase=arguments.getString("phase","");
        try{
            long elapsed=open();
            String detail;
            switch(phase){
                case "seed":seed();detail="two synthetic accounts, records, JPEG, kept login";break;
                case "verify":verify();detail="saved login, exact diary checks, account separation, privacy toggle";break;
                case "relaunch":assertDiary(ALPHA,"Fixture Alpha");detail="saved Alpha session and records after restart";break;
                case "security":security();detail="Keystore deletion, password recovery, authenticated backups and rejected malformed documents";break;
                case "alerts":alerts();detail="real AlarmManager delivery, cross-account redaction and active-account text";break;
                default:throw new AssertionError("Unknown phase");
            }
            out.putString("stream","PASS "+phase+" on Android API "+Build.VERSION.SDK_INT+" ("+detail+"). Activity/UI ready in "+elapsed+" ms.\n");
            finish(Activity.RESULT_OK,out);
        }catch(Throwable e){
            // Display test checkpoints rather than dumping account content or provider details.
            String reason=e instanceof AssertionError?e.getMessage():e.getClass().getSimpleName();
            out.putString("stream","FAIL "+phase+": "+reason+"\n");
            finish(Activity.RESULT_CANCELED,out);
        }
    }

    private long open()throws Exception{
        long start=SystemClock.elapsedRealtime();
        Intent main=new Intent(Intent.ACTION_MAIN).setComponent(new ComponentName(APP,APP+".Main"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        activity=startActivitySync(main);
        waitForIdleSync();
        AtomicReference<WebView> view=new AtomicReference<>();
        runOnMainSync(()->view.set(findWeb(activity.getWindow().getDecorView())));
        web=view.get();
        check(web!=null,"WebView present");
        long deadline=SystemClock.elapsedRealtime()+60000;
        while(SystemClock.elapsedRealtime()<deadline){
            if("true".equals(js("typeof Diary==='object'&&typeof loggedIn==='boolean'")))
                return SystemClock.elapsedRealtime()-start;
            SystemClock.sleep(150);
        }
        throw new AssertionError("packaged page handshake timed out");
    }

    private static WebView findWeb(View view){
        if(view instanceof WebView)return (WebView)view;
        if(view instanceof ViewGroup){
            ViewGroup group=(ViewGroup)view;
            for(int i=0;i<group.getChildCount();i++){
                WebView child=findWeb(group.getChildAt(i));
                if(child!=null)return child;
            }
        }
        return null;
    }

    private String js(String script)throws Exception{
        CountDownLatch done=new CountDownLatch(1);
        AtomicReference<String> result=new AtomicReference<>();
        runOnMainSync(()->web.evaluateJavascript(script,value->{result.set(value);done.countDown();}));
        check(done.await(40,TimeUnit.SECONDS),"WebView evaluation timed out");
        return result.get();
    }

    private void evalTrue(String expr,String checkpoint)throws Exception{
        check("true".equals(js(expr)),checkpoint);
    }
    private static void check(boolean value,String checkpoint){
        if(!value)throw new AssertionError(checkpoint);
    }
    private static String quote(String value){return JSONObject.quote(value);}

    private void login(String user,boolean create)throws Exception{
        evalTrue("Diary.authenticate("+quote(user)+","+quote(PASSWORD)+","+create+")==='ok'", "password sign-in");
    }
    private void logout()throws Exception{
        evalTrue("Diary.logout()","explicit sign-out");
        evalTrue("Diary.account()===''&&Diary.read()===''", "signed-out bridge does not read a diary");
    }
    private void seed()throws Exception{
        evalTrue("Diary.account()===''&&!Diary.configured()", "fresh disposable installation required");
        login(BETA,true);
        writeFixture("Fixture Beta");
        logout();
        login(ALPHA,true);
        writeFixture("Fixture Alpha");
    }
    private void writeFixture(String label)throws Exception{
        String fixture="(()=>{const n="+quote(label)+
            ",c=document.createElement('canvas');c.width=c.height=30;const g=c.getContext('2d');"+
            "g.fillStyle='#8465a5';g.fillRect(0,0,30,30);const jpg=c.toDataURL('image/jpeg').split(',')[1];"+
            "const record={logs:[{kind:0,i:0,name:'QA meal',g:17,time:'08:00'}],rx:[],notes:[],water:0,weight:3.2};"+
            "const cat={name:n,nick:'',owner:'QA',breed:'',medical:'',color:'',born:'',sex:0,fixed:false,"+
            "photo:jpg,gallery:[{date:'2025-01-01',caption:'QA photo',photo:jpg}],meds:[],hidden:[],times:{},"+
            "review:'23:30',wTime:'10:00',reviewOn:false,weightOn:false,care:[],days:{'2025-01-01':record}};"+
            "const data=JSON.stringify({schema:'paw1',index:0,en:true,greg:false,dark:false,cats:[cat]});"+
            "return validate(data,true).cats.length===1&&Diary.write(data)})();";
        evalTrue(fixture,"canonical diary and valid JPEG stored through native bridge");
        assertDiary(label.endsWith("Alpha")?ALPHA:BETA,label);
    }

    private void assertDiary(String user,String label)throws Exception{
        evalTrue("Diary.account()==="+quote(user)+"&&Diary.remembered()", "remembered account");
        evalTrue("(()=>{const c=validate(Diary.read(),true).cats[0];return c.name==="+quote(label)+
            "&&c.gallery[0].photo===c.photo&&c.gallery[0].caption==='QA photo'&&"+
            "c.days['2025-01-01'].logs[0].g===17&&c.days['2025-01-01'].weight===3.2})()","earlier records and photo intact");
    }

    private void verify()throws Exception{
        assertDiary(ALPHA,"Fixture Alpha");
        if(Build.VERSION.SDK_INT>=33){
            evalTrue("Diary.recentsSupported()&&!Diary.recentsHidden()", "default Recents visibility");
            evalTrue("Diary.privateRecents()&&Diary.recentsHidden()", "opt-in privacy saved");
            evalTrue("Diary.visibleRecents()&&!Diary.recentsHidden()", "default visibility restored");
        }
        logout();
        login(BETA,false);
        assertDiary(BETA,"Fixture Beta");
        logout();
        login(ALPHA,false);
        assertDiary(ALPHA,"Fixture Alpha");
    }

    private void security()throws Exception{
        assertDiary(ALPHA,"Fixture Alpha");
        evalTrue("(()=>{const old=Diary.read(),x=JSON.parse(old);x.cats[0].photo='/9j/AAAA';"+
            "return !Diary.write(JSON.stringify(x))&&!Diary.write('{bad}')&&Diary.read()===old})()",
            "Android JSON and image validation preserve data");
        backupRoundTrip();
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
        check(store.containsAlias("PawDiary.login.1"),"actual session key exists");
        store.deleteEntry("PawDiary.login.1");
        runOnMainSync(activity::finish);
        waitForIdleSync();
        open();
        evalTrue("Diary.account()===''&&Diary.read()===''", "unverifiable login denied");
        login(ALPHA,false);
        assertDiary(ALPHA,"Fixture Alpha");
    }

    private void backupRoundTrip()throws Exception{
        Object exported=new JSONTokener(js("Diary.read()")).nextValue();
        check(exported instanceof String,"diary available for backup");
        String original=(String)exported;
        Class<?> backup=activity.getClassLoader().loadClass(APP+".Backup");
        Method encrypt=backup.getDeclaredMethod("encrypt",String.class,char[].class);
        Method decrypt=backup.getDeclaredMethod("decrypt",byte[].class,char[].class);
        encrypt.setAccessible(true);decrypt.setAccessible(true);
        char[] good="synthetic-backup-password".toCharArray();
        char[] wrong="incorrect-backup-password".toCharArray();
        byte[] encrypted=null;
        try{
            encrypted=(byte[])encrypt.invoke(null,original,good);
            check(original.equals(decrypt.invoke(null,encrypted,good)),"Android provider backup round trip");
            rejectBackup(decrypt,encrypted,wrong,"wrong backup password rejected");
            encrypted[encrypted.length-1]^=1;
            rejectBackup(decrypt,encrypted,good,"damaged backup rejected");
            check(original.equals(new JSONTokener(js("Diary.read()")).nextValue()),
                "backup verification did not replace diary");
        }finally{
            Arrays.fill(good,'\0');Arrays.fill(wrong,'\0');
            if(encrypted!=null)Arrays.fill(encrypted,(byte)0);
        }
    }

    private static void rejectBackup(Method decrypt,byte[] data,char[] pass,String label)throws Exception{
        try{decrypt.invoke(null,data,pass);}
        catch(InvocationTargetException failure){
            check(failure.getCause() instanceof AEADBadTagException,label);
            return;
        }
        throw new AssertionError(label);
    }

    private void alerts()throws Exception{
        assertDiary(ALPHA,"Fixture Alpha");
        evalTrue("Diary.allowed()&&Diary.exact()","enable notifications and exact alarms on the disposable device");
        String time=LocalTime.now().plusSeconds(120).format(DateTimeFormatter.ofPattern("HH:mm",Locale.US));
        schedule(time,"QA OTHER PRIVATE NAME","QA OTHER PRIVATE BODY","care");
        logout();
        login(BETA,false);
        schedule(time,"QA ACTIVE TITLE","QA ACTIVE BODY","medicine");
        NotificationManager manager=getTargetContext().getSystemService(NotificationManager.class);
        boolean other=false,active=false;
        long deadline=SystemClock.elapsedRealtime()+140000;
        while(SystemClock.elapsedRealtime()<deadline&&!(other&&active)){
            for(StatusBarNotification posted:manager.getActiveNotifications()){
                Notification n=posted.getNotification();
                String title=String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TITLE));
                String body=String.valueOf(n.extras.getCharSequence(Notification.EXTRA_TEXT));
                check(!title.contains("QA OTHER")&&!body.contains("QA OTHER"),"other-account details are never posted");
                if(title.equals("PawDiary")&&body.equals("Care reminder"))other=true;
                if(title.equals("QA ACTIVE TITLE")&&body.equals("QA ACTIVE BODY")){
                    check(n.publicVersion!=null&&"Medication reminder".contentEquals(
                        n.publicVersion.extras.getCharSequence(Notification.EXTRA_TEXT)),
                        "public notification has category only");
                    active=true;
                }
            }
            if(!(other&&active))SystemClock.sleep(500);
        }
        check(other&&active,"both alarm notifications arrived");
        logout();
        login(ALPHA,false);
    }

    private void schedule(String time,String title,String body,String kind)throws Exception{
        JSONObject event=new JSONObject().put("section","health").put("cat",0).put("title",title)
            .put("body",body).put("time",time).put("kind",kind).put("locale","en");
        evalTrue("Diary.schedule(JSON.stringify(["+event+"]))","registered reminder");
    }
}
