package app.pawdiary.mobile;

import java.util.Arrays;

/** Document results are one-shot and bound to both the Android request and the account generation. */
final class DocumentSession {
    static final int PHOTO=10, EXPORT=11, IMPORT=12, GALLERY=13;
    private int sequence=1000;
    private Request active;
    private StagedRestore restore;

    static final class Request {
        final int code, kind;
        final long generation;
        final byte[] bytes;
        final boolean english;
        Request(int code,int kind,long generation,byte[] bytes,boolean english){
            this.code=code;this.kind=kind;this.generation=generation;this.bytes=bytes;this.english=english;
        }
        void clear(){if(bytes!=null)Arrays.fill(bytes,(byte)0);}
    }
    private static final class StagedRestore {
        final long generation;
        final String data;
        StagedRestore(long generation,String data){this.generation=generation;this.data=data;}
    }

    synchronized Request begin(int kind,long generation,byte[] bytes,boolean english){
        if(active!=null)return null;
        if(sequence==65535)sequence=1000;
        active=new Request(sequence++,kind,generation,bytes,english);
        return active;
    }
    synchronized Request complete(int code){
        if(active==null||active.code!=code)return null;
        Request request=active;active=null;
        return request;
    }
    synchronized boolean stage(long generation,String data){
        if(restore!=null&&restore.generation==generation)return false;
        restore=new StagedRestore(generation,data);
        return true;
    }
    synchronized String take(long generation){
        if(restore==null||restore.generation!=generation)return null;
        String raw=restore.data;restore=null;
        return raw;
    }
    synchronized void clear(){
        if(active!=null)active.clear();
        active=null;restore=null;
    }
}
