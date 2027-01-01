package app.pawdiary.mobile;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Build;

/** A per-installation setting. The diary and portable backups stay unchanged. */
final class PreviewPrivacy {
    private static final String KEY="hideRecents";
    private PreviewPrivacy(){}

    static boolean supported(){return Build.VERSION.SDK_INT>=33;}
    private static SharedPreferences settings(Activity activity){
        return activity.getSharedPreferences("interface",Activity.MODE_PRIVATE);
    }
    static boolean hidden(Activity activity){return supported()&&settings(activity).getBoolean(KEY,false);}

    static boolean save(Activity activity,boolean hidden){
        if(!supported())return false;
        SharedPreferences p=settings(activity);
        boolean previous=p.getBoolean(KEY,false);
        if(hidden==previous)return true;
        if(!p.edit().putBoolean(KEY,hidden).commit()){
            p.edit().putBoolean(KEY,previous).commit();
            return false;
        }
        return true;
    }
    static void apply(Activity activity){
        // This only affects the app switcher snapshot. User screenshots remain available.
        if(supported())activity.setRecentsScreenshotEnabled(!hidden(activity));
    }
}
