package app.pawdiary.mobile;
import android.util.JsonReader;
import android.util.JsonToken;
import java.io.*;
import java.util.*;
import java.nio.charset.StandardCharsets;

final class Guard {
    static final String BASE="https://appassets.androidplatform.net/assets/", HOME=BASE+"index.html";
    static String mime(String url,boolean top,String method){
        if(!"GET".equals(method)||!url.startsWith(BASE))return null;
        if(top)return HOME.equals(url)?"text/html":null;
        switch(url.substring(BASE.length())){
            case "ui.css":case "app.css":return "text/css";
            case "components.js":case "app.js":case "profile.js":case "care.js":case "feedings.js":case "shop.js":return "application/javascript";
            case "font.ttf":return "font/ttf";
            default:return null;
        }
    }
    static boolean fits(String s,int max){
        if(s==null||s.length()>max)return false;
        if(s.length()<=max/3)return true;
        byte[] bytes=s.getBytes(StandardCharsets.UTF_8);
        try{return bytes.length<=max;}finally{Arrays.fill(bytes,(byte)0);}
    }
    static boolean dimensions(int w,int h){
        return w>0&&h>0&&w<=16384&&h<=16384&&(long)w*h<=64000000L;
    }
    // Reject pathological nesting, duplicate names and excessive token counts before JS materializes a tree.
    static void document(String data,boolean events)throws IOException{
        if(!fits(data,events?1000000:Backup.MAX))throw new IOException();
        try(JsonReader r=new JsonReader(new StringReader(data))){
            r.setLenient(false);
            if(r.peek()!=(events?JsonToken.BEGIN_ARRAY:JsonToken.BEGIN_OBJECT))throw new IOException();
            new Guard().value(r,0);
            if(r.peek()!=JsonToken.END_DOCUMENT)throw new IOException();
        }
    }
    private static void checkPhoto(String text)throws IOException{
        if(text.isEmpty())return;
        if(text.length()>1400000||!text.startsWith("/9j/"))throw new IOException();
        byte[] raw=Base64.getDecoder().decode(text);
        try{
            if(raw.length<4||raw[raw.length-2]!=(byte)0xff||raw[raw.length-1]!=(byte)0xd9)throw new IOException();
            android.graphics.BitmapFactory.Options o=new android.graphics.BitmapFactory.Options();
            o.inJustDecodeBounds=true;
            android.graphics.BitmapFactory.decodeByteArray(raw,0,raw.length,o);
            if(!dimensions(o.outWidth,o.outHeight)||Math.max(o.outWidth,o.outHeight)>1440||!"image/jpeg".equals(o.outMimeType))throw new IOException();
        }finally{Arrays.fill(raw,(byte)0);}
    }
    private int nodes;
    private void value(JsonReader r,int depth)throws IOException{
        if(depth>10||++nodes>650000)throw new IOException();
        switch(r.peek()){
            case BEGIN_OBJECT:
                r.beginObject();
                Set<String> names=new HashSet<>();
                while(r.hasNext()){
                    String name=r.nextName();
                    if(name.length()>80||!names.add(name)||names.size()>40000)throw new IOException();
                    if(name.equals("photo")){
                        if(r.peek()!=JsonToken.STRING)throw new IOException();
                        checkPhoto(r.nextString());
                    }else value(r,depth+1);
                }
                r.endObject();break;
            case BEGIN_ARRAY:
                r.beginArray();int count=0;
                while(r.hasNext()){if(++count>50000)throw new IOException();value(r,depth+1);}
                r.endArray();break;
            case STRING:case NUMBER:if(r.nextString().length()>1500000)throw new IOException();break;
            case BOOLEAN:r.nextBoolean();break;
            case NULL:r.nextNull();break;
            default:throw new IOException();
        }
    }
}
