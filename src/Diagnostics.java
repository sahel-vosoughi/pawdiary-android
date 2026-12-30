package app.pawdiary.mobile;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.util.Log;
final class Diagnostics {
    static void report(Context c,String stage,Throwable e){
        if((c.getApplicationInfo().flags&ApplicationInfo.FLAG_DEBUGGABLE)!=0)
            Log.w("PawDiary",stage+" "+e.getClass().getSimpleName());
    }
}
