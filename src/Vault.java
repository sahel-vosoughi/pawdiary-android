package app.pawdiary.mobile;
import java.security.*;
import java.util.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import java.nio.charset.StandardCharsets;

/** Separate local keys for the revocable login and background scheduler. */
abstract class Vault {
    static final class MissingKey extends GeneralSecurityException {}
    static final String SESSION="PawDiary.login.1", ALERTS="PawDiary.alerts.1";
    abstract SecretKey get(String alias,boolean create)throws GeneralSecurityException;
    abstract void delete(String alias)throws GeneralSecurityException;
    final String seal(String alias,byte[] data)throws GeneralSecurityException {
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE,get(alias,true));
        c.updateAAD(alias.getBytes(StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(c.getIV())+"."+Base64.getEncoder().encodeToString(c.doFinal(data));
    }
    final byte[] open(String alias,String data)throws GeneralSecurityException {
        int split=data.indexOf('.');
        if(split!=16)throw new IllegalArgumentException("Invalid envelope");
        byte[] iv=Base64.getDecoder().decode(data.substring(0,split));
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE,get(alias,false),new GCMParameterSpec(128,iv));
        c.updateAAD(alias.getBytes(StandardCharsets.UTF_8));
        return c.doFinal(Base64.getDecoder().decode(data.substring(split+1)));
    }
}
