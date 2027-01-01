package app.pawdiary.mobile;
import java.io.*;
import java.util.*;
import javax.crypto.*;
import android.content.SharedPreferences;
import org.json.*;

public class SecurityTest{
 static class TestVault extends Vault{
  Map<String,SecretKey> keys=new HashMap<>();
  synchronized SecretKey get(String name,boolean create)throws java.security.GeneralSecurityException{
    if(!keys.containsKey(name)&&create){
      KeyGenerator g=KeyGenerator.getInstance("AES");g.init(256);keys.put(name,g.generateKey());
    }
    if(!keys.containsKey(name))throw new Vault.MissingKey();
    return keys.get(name);
  }
  void delete(String name)throws java.security.GeneralSecurityException{keys.remove(name);}
 }
 interface Attempt{void run()throws Exception;}
 static void reject(Attempt attempt)throws Exception{
   try{attempt.run();}catch(Exception good){return;}
   throw new AssertionError("invalid input accepted");
 }
 public static void main(String[] args)throws Exception{
    SharedPreferences p=AccountTest.memory();
    String username="sample", pass=UUID.randomUUID().toString();
    String data="{\"schema\":\"paw1\",\"example\":\"نمونه\"}";
    // Fixture is initialized by the previous source when supplied, otherwise the same account format.
    String previous=args.length>0?args[0]:"app.pawdiary.mobile.Accounts";
    Class<?> cls=Class.forName(previous);
    Object old=cls.getDeclaredConstructor(SharedPreferences.class).newInstance(p);
    assert cls.getDeclaredMethod("authenticate",String.class,String.class,boolean.class).invoke(old,username,pass,true).equals("ok");
    assert cls.getDeclaredMethod("write",String.class).invoke(old,data).equals(true);
    if(args.length==0)p.edit().remove("before6:"+username).commit();
    TestVault v=new TestVault();
    Accounts a=new Accounts(p,v);
    String original=p.getString("account:sample","");
    assert !a.resume();
    assert a.authenticate(username,pass,false).equals("ok")&&a.remembered();
    assert !AccountTest.disk.toString().contains(pass)&&!AccountTest.disk.toString().contains(data);
    assert a.read().equals(data)&&original.equals(p.getString("account:sample",""));
    a.park();assert a.awake()&&a.read().equals(data);a.release();
    Accounts next=new Accounts(p,v);
    assert next.resume()&&next.read().equals(data);
    assert next.write(data+" ");assert next.hasSnapshot()&&next.snapshot().equals(data);next.release();
    next=new Accounts(p,v);assert next.resume()&&next.read().equals(data+" ");
    assert next.snapshot().equals(data);assert next.logout();assert !new Accounts(p,v).resume();
    assert next.authenticate(username,pass,false).equals("ok");
    v.delete(Vault.SESSION);next.release();
    Accounts after=new Accounts(p,v);
    assert !after.resume()&&after.authenticate(username,pass,false).equals("ok");
    assert after.read().equals(data+" ");assert after.snapshot().equals(data);assert after.discardSnapshot()&&!after.hasSnapshot();after.logout();
    String account=p.getString("account:sample","");
    String salt=p.getString("salt:sample","");
    p.edit().putString("account:other",account).putString("salt:other",salt).commit();
    assert new Accounts(p,v).authenticate("other",pass,false).equals("denied");
    assert new Accounts(p,v).authenticate(username,pass,false).equals("ok");
    for(int i=1;i<=5;i++){
      Accounts bad=new Accounts(p,v);
      assert bad.authenticate(username,"invalid-test-value",false).equals(i<5?"denied":"wait");
    }
    assert new Accounts(p,v).authenticate(username,pass,false).equals("wait");
    Throttle t=new Throttle(p);long now=t.now();
    assert t.remaining("sample",now+31000)==0;
    t.failure("sample",now+31000);assert t.remaining("sample",now+31000)==60000;
    assert t.remaining("sample",now+2000000)==0;
    System.out.println("PASS: prior account, password login, persistent session, process restart, sign-out, missing device key, account binding, persistent throttling");
    char[] password=UUID.randomUUID().toString().toCharArray();
    byte[] f=Backup.encrypt(data,password);
    assert Backup.encrypted(f)&&Backup.decrypt(f,password).equals(data);
    assert !Backup.encrypted(data.getBytes("UTF-8"));
    for(int index:new int[]{0,8,9,25,37,f.length-1}){
     byte[] damaged=f.clone();damaged[index]^=1;
     reject(()->Backup.decrypt(damaged,password));
    }
    reject(()->Backup.decrypt(f,UUID.randomUUID().toString().toCharArray()));
    reject(()->Backup.decrypt(Arrays.copyOf(f,30),password));
    reject(()->Backup.decrypt(Arrays.copyOf(f,f.length-1),password));
    reject(()->Backup.read(new ByteArrayInputStream(new byte[Backup.FILE_MAX+1]),Backup.FILE_MAX));
    reject(()->Backup.utf8(new byte[]{(byte)0xff}));
    assert Guard.mime(Guard.HOME,true,"GET")!=null&&Guard.mime(Guard.HOME,false,"GET")==null;
    assert Guard.mime("https://example.org/",true,"GET")==null&&Guard.mime(Guard.HOME+"?x",true,"GET")==null;
    assert Guard.mime(Guard.BASE+"app.js",true,"GET")==null&&Guard.mime(Guard.BASE+"app.js",false,"POST")==null;
    assert !Guard.dimensions(12000,12000)&&!Guard.dimensions(0,100)&&Guard.dimensions(4000,3000);
    System.out.println("PASS: authenticated backup, header/salt/IV/data/tag, wrong password, truncation, size/encoding, URL and photo limits");
    p.edit().putString("events",new JSONArray().put(new JSONObject().put("owner",username).put("title","private").put("body","sensitive").put("cat",0).put("time","08:00").put("section","health")).toString()).commit();
    JSONArray events=Reminder.readEvents(p,v);
    String id=Reminder.owner(p,username);
    assert !id.isEmpty()&&!id.equals(username)&&!p.contains("events");
    assert !p.getString(Reminder.STORE,"").contains("sensitive");
    assert events.getJSONObject(0).getString("owner").equals(id)&&!events.toString().contains("sensitive");
    assert Reminder.readEvents(p,v).toString().equals(events.toString());
    JSONArray mixed=Reminder.combine(events,"other-id",events);
    assert mixed.length()==2;
    JSONArray remain=Reminder.combine(mixed,id,new JSONArray());
    assert remain.length()==1&&remain.getJSONObject(0).getString("owner").equals("other-id");
    reject(()->Reminder.combine(events,id,new JSONArray().put(new JSONObject().put("time","30:00"))));
    System.out.println("PASS: encrypted reminder migration, private text, account isolation, clearing and replacing schedules");
 }
}
