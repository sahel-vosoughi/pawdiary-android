package app.pawdiary.mobile;

import android.content.SharedPreferences;
import java.security.GeneralSecurityException;
import java.security.KeyStoreException;
import java.util.Arrays;
import java.util.UUID;
import javax.crypto.SecretKey;

public class SessionIsolationTest {
    private static final class Faults extends SecurityTest.TestVault {
        boolean failRead, failDelete, failCreate, failCommitAfterCreate;

        @Override synchronized SecretKey get(String name,boolean create)throws GeneralSecurityException{
            if(Vault.SESSION.equals(name)){
                if((create&&failCreate)||(!create&&failRead))throw new KeyStoreException();
                if(create&&failCommitAfterCreate)AccountTest.failNext=1;
            }
            return super.get(name,create);
        }
        @Override void delete(String name)throws GeneralSecurityException{
            if(failDelete&&Vault.SESSION.equals(name))throw new KeyStoreException();
            super.delete(name);
        }
    }

    public static void main(String[] args)throws Exception{
        SharedPreferences prefs=AccountTest.memory();
        Faults vault=new Faults();
        String aPass=UUID.randomUUID().toString(),bPass=UUID.randomUUID().toString();
        Accounts a=new Accounts(prefs,vault);
        assert a.authenticate("alpha",aPass,true).equals("ok");
        assert a.write("{\"fixture\":1}");
        a.release();
        Accounts b=new Accounts(prefs,vault);
        assert b.authenticate("bravo",bPass,true).equals("ok");
        assert b.write("{\"fixture\":2}");
        String alpha=Reminder.owner(prefs,"alpha"),bravo=Reminder.owner(prefs,"bravo");
        prefs.edit().putString("session.owner",alpha).commit();
        SavedLogin.Owner old=Accounts.verifiedOwner(prefs,vault);
        assert old!=null&&old.matches(prefs,bravo)&&!old.matches(prefs,alpha);
        assert !prefs.contains("session.owner");

        vault.failRead=true;
        assert Accounts.verifiedOwner(prefs,vault)==null;
        assert !new Accounts(prefs,vault).resume();
        vault.failRead=false;
        assert new Accounts(prefs,vault).resume();
        String diary=prefs.getString("account:bravo","");
        prefs.edit().putString("account:bravo","corrupt").commit();
        assert Accounts.verifiedOwner(prefs,vault)==null;
        prefs.edit().putString("account:bravo",diary).commit();

        b.release();
        vault.failDelete=true;
        AccountTest.failNext=1;
        assert a.authenticate("alpha",aPass,false).equals("error");
        assert a.current().isEmpty()&&Accounts.verifiedOwner(prefs,vault)==null;

        vault.failCreate=true;
        assert a.authenticate("alpha",aPass,false).equals("ok");
        assert !a.remembered()&&a.read().equals("{\"fixture\":1}");
        assert !old.matches(prefs,bravo)&&Accounts.verifiedOwner(prefs,vault)==null;
        assert !new Accounts(prefs,vault).resume();
        assert prefs.getString("account:bravo","").equals(diary);
        a.release();

        vault.failDelete=false;vault.failCreate=false;vault.failCommitAfterCreate=true;
        assert b.authenticate("bravo",bPass,false).equals("ok")&&!b.remembered();
        assert Accounts.verifiedOwner(prefs,vault)==null&&!prefs.contains("session.v1");
        vault.failCommitAfterCreate=false;
        b.release();
        assert b.authenticate("bravo",bPass,false).equals("ok")&&b.remembered();
        SavedLogin.Owner active=Accounts.verifiedOwner(prefs,vault);
        assert active!=null&&active.matches(prefs,bravo)&&!active.matches(prefs,alpha);
        assert b.logout()&&!active.matches(prefs,bravo)&&Accounts.verifiedOwner(prefs,vault)==null;
        System.out.println("PASS: verified notification owner, stale marker, wrong diary, Keystore and disk faults, account switch, logout");

        DocumentSession documents=new DocumentSession();
        byte[] export={1,2,3};
        DocumentSession.Request first=documents.begin(DocumentSession.EXPORT,1,export,false);
        assert first!=null&&documents.begin(DocumentSession.GALLERY,1,null,false)==null;
        documents.clear();
        assert Arrays.equals(export,new byte[3]);
        DocumentSession.Request second=documents.begin(DocumentSession.EXPORT,2,new byte[]{4},true);
        assert second!=null&&documents.complete(first.code)==null;
        assert documents.complete(second.code)==second&&documents.complete(second.code)==null;
        assert documents.stage(2,"synthetic JSON")&&!documents.stage(2,"new payload");
        assert documents.take(1)==null&&documents.take(2).equals("synthetic JSON")&&documents.take(2)==null;
        assert documents.stage(2,"cancelled");
        documents.clear();
        assert documents.take(2)==null;
        System.out.println("PASS: one-shot picker results, invalid account generation, interrupted restore, clearing pending data");
    }
}
