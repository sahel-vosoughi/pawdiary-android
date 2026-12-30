package app.pawdiary.mobile;
import android.security.keystore.*;
import javax.crypto.*;
import java.security.*;
import java.io.IOException;

final class AndroidVault extends Vault {
    static final AndroidVault INSTANCE=new AndroidVault();
    private static KeyStore store()throws GeneralSecurityException{
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
        try{ks.load(null);}catch(IOException e){throw new KeyStoreException(e);}
        return ks;
    }
    synchronized SecretKey get(String alias,boolean create)throws GeneralSecurityException{
        KeyStore ks=store();
        if(ks.containsAlias(alias)){
            Key key=ks.getKey(alias,null);
            if(!(key instanceof SecretKey))throw new UnrecoverableKeyException();
            return (SecretKey)key;
        }
        if(!create)throw new Vault.MissingKey();
        KeyGenerator g=KeyGenerator.getInstance("AES","AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
          .setKeySize(256).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
          .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setRandomizedEncryptionRequired(true).build());
        return g.generateKey();
    }
    synchronized void delete(String alias)throws GeneralSecurityException{KeyStore ks=store();if(ks.containsAlias(alias))ks.deleteEntry(alias);}
}
