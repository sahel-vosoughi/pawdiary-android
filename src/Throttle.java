package app.pawdiary.mobile;
import android.content.SharedPreferences;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.function.LongSupplier;

/** Timeouts run on elapsed device time. Wall-clock and timezone changes cannot shorten them. */
final class Throttle {
    private static final String DEVICE="attempts:device";
    private final SharedPreferences p;
    private final int boot;
    private final LongSupplier uptime;
    Throttle(SharedPreferences prefs){this(prefs,0,()->System.nanoTime()/1000000L);}
    Throttle(SharedPreferences prefs,int bootCount,LongSupplier ticks){p=prefs;boot=bootCount;uptime=ticks;}
    long now(){return uptime.getAsLong();}
    private String bucket(String user){
        try{return "attempts:"+Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-256").digest(user.getBytes(StandardCharsets.UTF_8)));}
        catch(Exception ex){throw new IllegalStateException(ex);}
    }
    private int count(String k){return Math.max(0,Math.min(25,p.getInt(k,0)));}
    private SharedPreferences.Editor clear(SharedPreferences.Editor edit,String k){
        return edit.remove(k).remove(k+":at").remove(k+":tick").remove(k+":boot");
    }
    private long waitFor(String k,long now){
        int n=count(k);
        if(n==0)return 0;
        long at=p.getLong(k+":tick",-1);
        if(at<0||now<at||p.getInt(k+":boot",Integer.MIN_VALUE)!=boot){
            // A legacy counter has no trustworthy elapsed timestamp. Start it once.
            // After reboot, elapsed time since boot is a lower bound on time since failure.
            at=at<0?now:0L;
            p.edit().putLong(k+":tick",at).putInt(k+":boot",boot).remove(k+":at").commit();
        }
        long age=now-at;
        if(age>=1800000L){clear(p.edit(),k).commit();return 0;}
        return n<5?0:Math.max(0,(30000L<<Math.min(4,n-5))-age);
    }
    long remaining(String name,long ticks){
        long a=waitFor(DEVICE,ticks);
        return name.isEmpty()?a:Math.max(a,waitFor(bucket(name),ticks));
    }
    void failure(String name,long ticks){
        SharedPreferences.Editor e=p.edit();
        for(String k:name.isEmpty()?new String[]{DEVICE}:new String[]{DEVICE,bucket(name)})
            e.putInt(k,Math.min(25,count(k)+1)).putLong(k+":tick",ticks).putInt(k+":boot",boot).remove(k+":at");
        e.commit();
    }
    void success(String name){clear(clear(p.edit(),DEVICE),bucket(name)).commit();}
}
