package app.pawdiary.mobile;

import android.content.SharedPreferences;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.Arrays;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

/** The only durable identity for a remembered login is its authenticated envelope. */
final class SavedLogin {
    private static final String RECORD="session.v1", LEGACY_OWNER="session.owner";
    private static final int KEY_BYTES=32;
    private SavedLogin(){}

    static final class Login {
        final String name, envelope;
        final SecretKey key;
        Login(String name,SecretKey key,String envelope){
            this.name=name;this.key=key;this.envelope=envelope;
        }
    }

    static synchronized Login read(SharedPreferences prefs,Vault vault)throws GeneralSecurityException{
        if(vault==null)return null;
        String envelope=prefs.getString(RECORD,"");
        if(envelope.isEmpty()||envelope.length()>1024)return null;
        byte[] data=vault.open(Vault.SESSION,envelope);
        try{
            if(data.length<=KEY_BYTES)throw new GeneralSecurityException("Invalid session");
            String name=new String(data,KEY_BYTES,data.length-KEY_BYTES,StandardCharsets.UTF_8);
            if(name.length()<3||name.length()>48)throw new GeneralSecurityException("Invalid session");
            return new Login(name,new SecretKeySpec(data,0,KEY_BYTES,"AES"),envelope);
        }finally{Arrays.fill(data,(byte)0);}
    }

    static synchronized boolean revoke(SharedPreferences prefs,Vault vault){
        boolean erased=prefs.edit().remove(RECORD).remove(LEGACY_OWNER).commit();
        if(vault!=null)try{
            vault.delete(Vault.SESSION);
            return true;
        }catch(GeneralSecurityException|RuntimeException inaccessible){
            // A committed removal independently revokes the login.
            return erased;
        }
        return erased;
    }

    static synchronized void removeLegacyOwner(SharedPreferences prefs){
        if(prefs.contains(LEGACY_OWNER))prefs.edit().remove(LEGACY_OWNER).commit();
    }

    static synchronized boolean remember(SharedPreferences prefs,Vault vault,String name,SecretKey key){
        if(vault==null)return false;
        byte[] raw=key.getEncoded();
        byte[] user=name.getBytes(StandardCharsets.UTF_8);
        byte[] data=Arrays.copyOf(raw,KEY_BYTES+user.length);
        try{
            System.arraycopy(user,0,data,KEY_BYTES,user.length);
            String envelope=vault.seal(Vault.SESSION,data);
            if(prefs.edit().putString(RECORD,envelope).remove(LEGACY_OWNER).commit())return true;
            revoke(prefs,vault);
            return false;
        }catch(GeneralSecurityException|RuntimeException failure){
            revoke(prefs,vault);
            return false;
        }finally{
            Arrays.fill(raw,(byte)0);
            Arrays.fill(data,(byte)0);
        }
    }

    /** Bound to the exact saved login. Recheck before each notification is posted. */
    static final class Owner {
        private final String envelope,id;
        Owner(Login login,String id){this.envelope=login.envelope;this.id=id;}
        boolean matches(SharedPreferences prefs,String expected){
            return !id.isEmpty()&&id.equals(expected)&&envelope.equals(prefs.getString(RECORD,""));
        }
    }
}
