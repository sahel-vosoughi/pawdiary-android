package app.pawdiary.mobile;
import java.io.*;
import java.util.*;
import java.nio.*;
import java.nio.charset.*;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.*;

/** Version 1: magic/version, random 16-byte salt, 12-byte nonce, AES-GCM ciphertext/tag.
 * The version fixes the KDF parameters. No work factor is taken from the file. */
final class Backup {
    private static final byte[] MAGIC={'P','A','W','D','I','A','R','Y',1};
    private static final int HEADER=MAGIC.length+28;
    static final int MAX=12000000, FILE_MAX=MAX+HEADER+16;
    private static final class Buffer extends ByteArrayOutputStream {
        void wipe(){Arrays.fill(buf,(byte)0);}
    }
    static byte[] read(InputStream stream,int max)throws IOException{
        if(stream==null)throw new IOException();
        Buffer out=new Buffer();
        byte[] buf=new byte[16384];
        try{for(int n;(n=stream.read(buf))!=-1;){
            if(n==0||out.size()>max-n)throw new IOException();
            out.write(buf,0,n);
        }
        if(out.size()==0)throw new IOException();
        return out.toByteArray();
        }finally{Arrays.fill(buf,(byte)0);out.wipe();}
    }
    static boolean encrypted(byte[] data)throws IOException{
        if(data.length>FILE_MAX||data.length==0)throw new IOException();
        if(data[0]!='P')return false;
        if(data.length<=HEADER+16||!Arrays.equals(Arrays.copyOf(data,MAGIC.length),MAGIC))throw new IOException();
        return true;
    }
    static String utf8(byte[] input)throws IOException{
        if(input.length>MAX)throw new IOException();
        return StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(input)).toString();
    }
    private static Cipher cipher(char[] password,byte[] header,int mode)throws GeneralSecurityException{
        if(password.length<10||password.length>128)throw new InvalidKeyException();
        PBEKeySpec spec=new PBEKeySpec(password,Arrays.copyOfRange(header,MAGIC.length,MAGIC.length+16),600000,256);
        byte[] key=null;
        try{
            key=SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
            Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
            c.init(mode,new SecretKeySpec(key,"AES"),new GCMParameterSpec(128,header,HEADER-12,12));
            c.updateAAD(header);
            return c;
        }finally{spec.clearPassword();if(key!=null)Arrays.fill(key,(byte)0);}
    }
    static byte[] encrypt(String raw,char[] password)throws Exception{
        if(raw==null||raw.isEmpty()||raw.length()>MAX)throw new IOException();
        byte[] plain=raw.getBytes(StandardCharsets.UTF_8);
        try{
            if(plain.length>MAX)throw new IOException();
            byte[] header=new byte[HEADER];new SecureRandom().nextBytes(header);
            System.arraycopy(MAGIC,0,header,0,MAGIC.length);
            Cipher c=cipher(password,header,Cipher.ENCRYPT_MODE);
            byte[] result=Arrays.copyOf(header,HEADER+c.getOutputSize(plain.length));
            int n=c.doFinal(plain,0,plain.length,result,HEADER);
            return n==result.length-HEADER?result:Arrays.copyOf(result,HEADER+n);
        }finally{Arrays.fill(plain,(byte)0);}
    }
    static String decrypt(byte[] bytes,char[] password)throws Exception{
        if(!encrypted(bytes))throw new IOException();
        Cipher c=cipher(password,Arrays.copyOf(bytes,HEADER),Cipher.DECRYPT_MODE);
        byte[] plain=c.doFinal(bytes,HEADER,bytes.length-HEADER);
        try{return utf8(plain);}finally{Arrays.fill(plain,(byte)0);}
    }
}
