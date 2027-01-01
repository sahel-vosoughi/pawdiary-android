package app.pawdiary.mobile;

import android.content.SharedPreferences;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.Base64;
import java.util.Locale;
import java.util.Random;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.json.JSONArray;
import org.json.JSONObject;

/** Host measurements only. Does not measure Android rendering, decoding, Keystore or storage. */
public class StressTest {
    private static long elapsedMillis(long start){return (System.nanoTime()-start)/1_000_000;}
    private static String syntheticJpeg()throws Exception{
        BufferedImage image=new BufferedImage(420,420,BufferedImage.TYPE_INT_RGB);
        Random random=new Random(63);
        for(int y=0;y<420;y++)for(int x=0;x<420;x++)image.setRGB(x,y,random.nextInt(0x1000000));
        try(ByteArrayOutputStream out=new ByteArrayOutputStream()){
            if(!ImageIO.write(image,"jpeg",out))throw new IllegalStateException("JPEG writer missing");
            return Base64.getEncoder().encodeToString(out.toByteArray());
        }
    }
    public static void main(String[] args)throws Exception{
        SharedPreferences p=AccountTest.memory();
        SecurityTest.TestVault v=new SecurityTest.TestVault();
        Accounts a=new Accounts(p,v);
        assert a.authenticate("synthetic",UUID.randomUUID().toString(),true).equals("ok");
        String photo=syntheticJpeg();
        JSONArray cats=new JSONArray(),reminders=new JSONArray();
        for(int cat=0;cat<8;cat++){
            JSONObject days=new JSONObject();
            for(int day=0;day<300;day++){
                days.put(LocalDate.of(2024,1,1).plusDays(day).toString(),new JSONObject().put("weight",3.25)
                    .put("logs",new JSONArray().put(new JSONObject().put("grams",15).put("time","08:40"))));
            }
            JSONArray gallery=new JSONArray();
            // Fill the per-cat gallery cap for two cats without exceeding the account byte cap.
            if(cat<2)for(int n=0;n<24;n++)gallery.put(new JSONObject().put("photo",photo).put("caption","fixture "+n));
            cats.put(new JSONObject().put("name","fixture "+cat).put("days",days).put("gallery",gallery));
            for(int n=0;n<64;n++)reminders.put(new JSONObject().put("cat",cat).put("section","feed")
                .put("time",String.format(Locale.ROOT,"%02d:%02d",n/4,n%4*15)).put("title","fixture").put("body","15 g"));
        }
        String diary=new JSONObject().put("schema","paw1").put("cats",cats).toString();
        assert Guard.fits(diary,Backup.MAX);
        char[] password=UUID.randomUUID().toString().toCharArray();
        try{
            System.out.printf(Locale.ROOT,"Host fixture: %,d UTF-8 bytes, 8 cats, 2400 diary days, 48 photos, 512 reminders%n",
                diary.getBytes(StandardCharsets.UTF_8).length);
            for(int i=0;i<3;i++){
                long start=System.nanoTime();
                assert a.write(diary);
                long write=elapsedMillis(start);
                start=System.nanoTime();
                Accounts recovered=new Accounts(p,v);
                assert recovered.resume()&&recovered.read().equals(diary);
                long resume=elapsedMillis(start);
                start=System.nanoTime();
                assert Accounts.verifiedOwner(p,v)!=null;
                long owner=elapsedMillis(start);
                start=System.nanoTime();
                byte[] export=Backup.encrypt(diary,password);
                assert Backup.decrypt(export,password).equals(diary);
                long backup=elapsedMillis(start);
                Arrays.fill(export,(byte)0);
                start=System.nanoTime();
                JSONArray prepared=Reminder.combine(new JSONArray(),"fixture",reminders);
                for(int n=0;n<prepared.length();n++)
                    assert Reminder.after(prepared.getJSONObject(n),1704090000000L,ZoneId.of("Asia/Tehran"))>1704090000000L;
                long schedule=elapsedMillis(start);
                System.out.printf(Locale.ROOT,"Run %d ms: write=%d resume=%d owner=%d backup-round-trip=%d schedule=%d%n",
                    i+1,write,resume,owner,backup,schedule);
                if(i<2)assert a.write(diary+" ");
            }
        }finally{Arrays.fill(password,'\0');}
        System.out.println("PASS: repeated large diary, authentication, schedule and encrypted-backup operations");
    }
}
