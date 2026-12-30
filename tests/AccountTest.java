package app.pawdiary.mobile;
import java.util.*;
import java.lang.reflect.Proxy;
import android.content.SharedPreferences;

public class AccountTest {
 static int failNext;
 static final Map<String,Object> disk=new HashMap<>();
 static SharedPreferences memory(){
    return (SharedPreferences) Proxy.newProxyInstance(AccountTest.class.getClassLoader(),new Class[]{SharedPreferences.class,SharedPreferences.Editor.class},(p,m,a)->{
      switch(m.getName()){
       case "getInt": case "getLong": case "getString": case "getBoolean":return disk.getOrDefault(a[0],a[1]);
       case "contains":return disk.containsKey(a[0]);
       case "putInt": case "putLong": case "putBoolean": case "putString":disk.put((String)a[0],a[1]);return p;
       case "remove":disk.remove(a[0]);return p;
       case "commit":if(failNext>0){failNext--;return false;}return true;
       case "edit":return p;
       default:throw new AssertionError(m.getName());
      }
    });
 }
 public static void main(String[] args) {
    SharedPreferences prefs=memory();
    String pass=UUID.randomUUID().toString(),pass2=UUID.randomUUID().toString(),secret="نمونه از نسخه قبلی";
    disk.put("data",secret);
    Accounts a=new Accounts(prefs);
    assert !a.write("logged out");
    assert a.authenticate("first",pass,true).equals("ok");
    assert secret.equals(a.read());
    assert !disk.containsKey("data")&&!disk.toString().contains(secret);
    assert a.write("new diary");
    assert !disk.toString().contains("new diary");
    a.logout();assert a.read().isEmpty();
    assert a.authenticate("FIRST",pass,true).equals("taken");
    assert a.authenticate("first","wrong-password",false).equals("denied");
    assert a.authenticate("دیگری",pass2,true).equals("ok");
    assert a.read().isEmpty();
    assert a.write("second diary");a.logout();
    a=new Accounts(prefs);
    assert a.authenticate("دیگری",pass2,false).equals("ok");
    assert a.read().equals("second diary");a.logout();
    assert a.authenticate("first",pass,false).equals("ok");
    assert a.read().equals("new diary");
    System.out.println("Migration, encryption round trip, wrong password, isolation and restart passed.");
 }
}
