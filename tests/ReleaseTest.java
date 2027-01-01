package app.pawdiary.mobile;
import android.content.SharedPreferences;
import java.util.*;
import java.io.*;
import java.security.*;
import javax.crypto.SecretKey;
import org.json.*;

public class ReleaseTest{
 static class Provider extends SecurityTest.TestVault{
   String offline="";
   @Override synchronized SecretKey get(String alias,boolean create)throws GeneralSecurityException{
     if(offline.equals(alias))throw new KeyStoreException("temporarily inaccessible");
     return super.get(alias,create);
   }
 }
 public static void main(String[] args)throws Exception{
    SharedPreferences p=AccountTest.memory();
    long[] tick={12345678};
    Throttle t=new Throttle(p,100,()->tick[0]);
    for(int i=0;i<5;i++)t.failure("abc",t.now());
    assert t.remaining("abc",t.now())==30000;
    tick[0]+=5000;
    for(long wall:new long[]{1,Long.MAX_VALUE}){
      p.edit().putLong("attempts:device:at",wall).commit();
      assert new Throttle(p,100,()->tick[0]).remaining("abc",tick[0])==25000;
    }
    tick[0]=1000;
    t=new Throttle(p,101,()->tick[0]);
    assert t.remaining("abc",t.now())==29000;
    tick[0]+=29000;assert t.remaining("abc",t.now())==0;
    t.success("abc");
    p.edit().putInt("attempts:device",5).putLong("attempts:device:at",1).commit();
    assert t.remaining("",t.now())==30000&&!p.contains("attempts:device:at");
    t.success("abc");
    System.out.println("PASS: elapsed time, legacy counter, process recreation and simulated reboot");
    String pass=UUID.randomUUID().toString(), name="fixture",old="{\"schema\":\"paw1\",\"n\":0}", changed=old.replace("0","1");
    Provider v=new Provider();
    Class<?> c=Class.forName(args.length>1?args[1]:Accounts.class.getName());
    Object previous=c.getDeclaredConstructor(SharedPreferences.class,Vault.class).newInstance(p,v);
    assert c.getDeclaredMethod("authenticate",String.class,String.class,boolean.class).invoke(previous,name,pass,true).equals("ok");
    assert c.getDeclaredMethod("write",String.class).invoke(previous,old).equals(true);
    String original=p.getString("account:fixture","");
    Accounts a=new Accounts(p,v);
    assert a.resume()&&a.read().equals(old)&&original.equals(p.getString("account:fixture",""));
    a.park();assert a.awake()&&a.read().equals(old);
    a.release();
    p.edit().putString("session.v1","invalid").commit();
    a=new Accounts(p,v);assert !a.resume();
    assert a.authenticate(name,pass,false).equals("ok")&&a.read().equals(old);
    a.release();
    v.offline=Vault.SESSION;assert !new Accounts(p,v).resume();
    v.offline="";a=new Accounts(p,v);assert a.resume()&&a.read().equals(old);
    System.out.println("PASS: saved session from "+c.getSimpleName()+", corrupt session, password recovery, temporary provider error");
    p.edit().remove("before6:fixture").commit();
    char[] password=UUID.randomUUID().toString().toCharArray();
    byte[] encrypted=Backup.encrypt(changed,password);
    for(byte[] data:new byte[][]{encrypted,changed.getBytes("UTF-8")}){
      String candidate=Backup.encrypted(data)?Backup.decrypt(data,password):Backup.utf8(data);
      AccountTest.failNext=1;
      assert !a.write(candidate)&&a.read().equals(old)&&!a.hasSnapshot();
      a.release();a=new Accounts(p,v);
      assert a.resume()&&a.read().equals(old)&&original.equals(p.getString("account:fixture",""));
      SecurityTest.reject(()->Backup.read(new InputStream(){
        int pos;
        public int read()throws IOException{if(pos>=data.length/2)throw new IOException();return data[pos++]&255;}
      },Backup.FILE_MAX));
      assert a.read().equals(old);
    }
    assert a.write(changed)&&a.write(changed+" ")&&a.write(changed+"  ");
    a.release();a=new Accounts(p,v);assert a.resume()&&a.snapshot().equals(old);
    AccountTest.failNext=1;assert !a.discardSnapshot()&&a.snapshot().equals(old);
    assert a.discardSnapshot()&&a.write(changed)&&!a.hasSnapshot();
    System.out.println("PASS: interrupted reads and failed commits for both formats, snapshot lifetime and deletion rollback");
    JSONArray incoming=new JSONArray().put(new JSONObject().put("cat",0).put("time","08:00").put("section","feed").put("title","example").put("body","example"));
    String id=Reminder.owner(p,name);boolean[] rebuilt={false};
    p.edit().putString("events","[]").commit();AccountTest.failNext=1;
    SecurityTest.reject(()->Reminder.readEvents(p,v));
    assert p.contains("events")&&!p.contains(Reminder.STORE);
    assert Reminder.update(p,v,id,incoming,rebuilt).length()==1&&!rebuilt[0];
    assert Reminder.update(p,v,"other",incoming,rebuilt).length()==2;
    String prior=p.getString(Reminder.STORE,"");
    v.offline=Vault.ALERTS;
    SecurityTest.reject(()->Reminder.update(p,v,id,incoming,rebuilt));
    assert p.getString(Reminder.STORE,"").equals(prior)&&!rebuilt[0];
    v.offline="";v.delete(Vault.ALERTS);
    assert Reminder.update(p,v,id,incoming,rebuilt).length()==1&&rebuilt[0];
    rebuilt[0]=false;
    assert Reminder.update(p,v,"other",incoming,rebuilt).length()==2&&!rebuilt[0];
    v.delete(Vault.ALERTS);v.get(Vault.ALERTS,true);
    assert Reminder.update(p,v,id,incoming,rebuilt).length()==1&&rebuilt[0];
    assert Reminder.readEvents(p,v).length()==1&&new Accounts(p,v).resume()&&a.read().equals(changed);
    System.out.println("PASS: legacy alarm commit rollback, transient provider, missing and replaced keys, separate diary and session");
    AccountTest.disk.clear();
    Accounts other=new Accounts(p,new Provider());
    assert other.authenticate("second",UUID.randomUUID().toString(),true).equals("ok");
    assert other.write(Backup.decrypt(encrypted,password))&&other.read().equals(changed);
    JSONObject meal=new JSONObject().put("section","feed").put("kind","feed").put("locale","en").put("body","15 g dry food");
    assert Reminder.alertBody(meal,false,true).equals("15 g dry food");
    assert Reminder.alertBody(meal,true,true).equals("Meal time");
    assert Reminder.alertBody(meal,false,false).equals("Meal time");
    JSONObject legacy=new JSONObject().put("section","weight").put("body","برای دیدن یادآور، برنامه را باز کن.");
    assert Reminder.alertBody(legacy,false,true).equals("یادآور وزن‌کشی");
    System.out.println("PASS: independent backup password and fresh simulated installation");
 }
}
