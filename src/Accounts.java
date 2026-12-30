package app.pawdiary.mobile;

import android.content.SharedPreferences;
import java.security.*;
import java.util.*;
import java.nio.charset.StandardCharsets;
import javax.crypto.*;
import javax.crypto.spec.*;

/** Device-local accounts. Keep the v0.5 password-based account format. A revocable device key wraps a login separately. */
final class Accounts {
    private static final String PREFIX = "account:";
    private static final int ROUNDS = 600000;
    private static final SecureRandom rng = new SecureRandom();
    private final SharedPreferences prefs;
    private String user = "";
    private SecretKey key;
    private String plain;
    private final Vault vault;
    private final Throttle throttle;
    private static final String LOGIN="session.v1";
    private boolean remembered;
    private long remaining;
    private String loadedCipher;
    private boolean started;
    private long generation;
    Accounts(SharedPreferences prefs){this(prefs,null);}
    Accounts(SharedPreferences prefs,Vault v){this(prefs,v,new Throttle(prefs));}
    Accounts(SharedPreferences prefs,Vault v,Throttle t){this.prefs=prefs;vault=v;throttle=t;}
    synchronized long generation(){return generation;}
    synchronized boolean remembered(){return remembered;}
    synchronized int retrySeconds(){return (int)((remaining+999)/1000);}
    synchronized boolean resume(){
        if(started)return key!=null;
        started=true;
        return restoreLogin();
    }
    private boolean restoreLogin(){
        if(vault==null)return false;
        byte[] blob=null;
        try{
            String saved=prefs.getString(LOGIN,"");
            if(saved.isEmpty()||saved.length()>1024)return false;
            blob=vault.open(Vault.SESSION,saved);
            if(blob.length<=32)return false;
            String name=new String(blob,32,blob.length-32,StandardCharsets.UTF_8);
            if(name.isEmpty()||(!user.isEmpty()&&!user.equals(name)))return false;
            SecretKey candidate=new SecretKeySpec(blob,0,32,"AES");
            String encoded=prefs.getString(PREFIX+name,"");
            String data=open(name,candidate,encoded);
            if(loadedCipher!=null&&!loadedCipher.equals(encoded))return false;
            user=name;key=candidate;plain=data;loadedCipher=encoded;remembered=true;
            return true;
        }catch(Exception e){return false;}
        finally{if(blob!=null)Arrays.fill(blob,(byte)0);}
    }
    private boolean remember(){
        if(vault==null)return false;
        byte[] raw=key.getEncoded(),name=user.getBytes(StandardCharsets.UTF_8),blob=new byte[32+name.length];
        try{
            System.arraycopy(raw,0,blob,0,32);System.arraycopy(name,0,blob,32,name.length);
            // Full password authentication has succeeded. Replace any stale or invalidated session only.
            vault.delete(Vault.SESSION);
            String wrapped=vault.seal(Vault.SESSION,blob);
            return prefs.edit().putString(LOGIN,wrapped).putString("session.owner",Reminder.owner(prefs,user)).commit();
        }catch(Exception e){return false;}
        finally{Arrays.fill(raw,(byte)0);Arrays.fill(blob,(byte)0);}
    }
    synchronized void park(){
        if(remembered){key=null;plain=null;}
    }
    synchronized boolean awake(){
        return key!=null||(!user.isEmpty()&&remembered&&restoreLogin());
    }
    synchronized void release(){user="";key=null;plain=null;loadedCipher=null;remembered=false;generation++;}
    synchronized boolean logout(){
        boolean removed=prefs.edit().remove(LOGIN).remove("session.owner").commit();
        if(vault!=null)try{vault.delete(Vault.SESSION);removed=true;}catch(Exception ignored){}
        release();started=true;
        return removed;
    }



    private static byte[] random(int n) {byte[] a=new byte[n];rng.nextBytes(a);return a;}
    private static String encode(byte[] bytes){return Base64.getEncoder().encodeToString(bytes);}
    private static byte[] decode(String text){return Base64.getDecoder().decode(text);}
    private static SecretKey derive(String pwd,byte[] salt) throws GeneralSecurityException {
        char[] chars=pwd.toCharArray();
        PBEKeySpec spec;
        try{spec=new PBEKeySpec(chars,salt,ROUNDS,256);}
        finally{Arrays.fill(chars,'\0');}
        try {
            byte[] raw=SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
            try {return new SecretKeySpec(raw,"AES");} finally {Arrays.fill(raw,(byte)0);}
        } finally {spec.clearPassword();}
    }
    private static String seal(String user,SecretKey key,String data) throws GeneralSecurityException {
        byte[] iv=random(12);
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE,key,new GCMParameterSpec(128,iv));
        c.updateAAD(user.getBytes(StandardCharsets.UTF_8));
        byte[] bytes=data.getBytes(StandardCharsets.UTF_8);
        try{return encode(iv)+"."+encode(c.doFinal(bytes));}
        finally{Arrays.fill(bytes,(byte)0);}
    }
    private static String open(String user,SecretKey key,String text)throws GeneralSecurityException {
        int split=text.indexOf('.');
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,decode(text.substring(0,split))));
        c.updateAAD(user.getBytes(StandardCharsets.UTF_8));
        byte[] plain=c.doFinal(decode(text.substring(split+1)));
        try{return new String(plain,StandardCharsets.UTF_8);}
        finally{Arrays.fill(plain,(byte)0);}
    }
    synchronized String authenticate(String username,String pass,boolean register){
        if(!user.isEmpty())return "busy";
        if(username==null||pass==null||username.length()>128)return "invalid";
        started=true;
        String name=username.trim().toLowerCase(Locale.ROOT);
        if(name.length()<3||name.length()>48||pass.length()<8||pass.length()>128)return "invalid";

        String id=PREFIX+name;
        boolean exists=prefs.contains(id);
        String bucket=exists?name:"";
        remaining=throttle.remaining(bucket,throttle.now());
        if(remaining>0)return "wait";
        if(register&&exists)return "taken";
        try {
            String saltKey="salt:"+name;
            byte[] salt=exists?decode(prefs.getString(saltKey,"")):random(16);
            SecretKey candidate=derive(pass,salt);
            String data;
            if(register){
                boolean first=!prefs.getBoolean("configured",false);
                data=first?prefs.getString("data",""):"";
                SharedPreferences.Editor edit=prefs.edit().putString(id,seal(name,candidate,data))
                  .putString(saltKey,encode(salt)).putBoolean("configured",true);
                if(first)edit.remove("data");
                if(!edit.commit()){
                    SharedPreferences.Editor undo=prefs.edit().remove(id).remove(saltKey);
                    if(first)undo.putString("data",data).remove("configured");
                    undo.commit();
                    return "error";
                }
            } else {
                if(!exists)return failed(bucket);
                data=open(name,candidate,prefs.getString(id,""));
            }
            key=candidate;user=name;plain=data;loadedCipher=prefs.getString(id,"");generation++;
            throttle.success(name);
            remembered=remember();
            return "ok";
        }catch(AEADBadTagException e){return failed(bucket);}
        catch(Exception e){return "error";}
    }
    private String failed(String bucket){
        long now=throttle.now();
        throttle.failure(bucket,now);
        remaining=throttle.remaining(bucket,now);
        return remaining>0?"wait":"denied";
    }
    synchronized boolean write(String data){
        if(data==null||!awake())return false;
        if(data.equals(plain))return true;
        if(!Guard.fits(data,Backup.MAX))return false;
        synchronized(Accounts.class){
            String id=PREFIX+user;
            if(!prefs.getString(id,"").equals(loadedCipher))return false;
            try{
                String next=seal(user,key,data);
                // Store the original encrypted bytes alongside the first 0.6 change, once per account.
                String before="before6:"+user;
                boolean first=!prefs.contains(before);
                SharedPreferences.Editor edit=prefs.edit().putString(id,next);
                if(first)edit.putString(before,plain.isEmpty()?"":loadedCipher);
                if(!edit.commit()){
                    // SharedPreferences applies to its in-memory map before the disk result.
                    SharedPreferences.Editor undo=prefs.edit().putString(id,loadedCipher);
                    if(first)undo.remove(before);
                    undo.commit();
                    return false;
                }
                plain=data;loadedCipher=next;return true;
            }catch(Exception e){return false;}
        }
    }
    synchronized boolean hasSnapshot(){
        return !user.isEmpty()&&!prefs.getString("before6:"+user,"").isEmpty();
    }
    synchronized String snapshot()throws GeneralSecurityException{
        if(!hasSnapshot()||!awake())throw new GeneralSecurityException();
        return open(user,key,prefs.getString("before6:"+user,""));
    }
    synchronized boolean discardSnapshot(){
        if(!hasSnapshot())return false;
        String id="before6:"+user,previous=prefs.getString(id,"");
        if(prefs.edit().putString(id,"").commit())return true;
        prefs.edit().putString(id,previous).commit();
        return false;
    }
    synchronized String read(){return awake()?plain:user.isEmpty()?"":null;}
    synchronized String current(){return user;}
}
