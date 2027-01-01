package app.pawdiary.mobile;

import android.content.ContentResolver;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageDecoder;
import android.net.Uri;
import android.os.Build;
import java.io.*;
import java.util.Arrays;

final class DocumentImages {
  private DocumentImages(){}
  static byte[] readJpeg(ContentResolver resolver,Uri uri)throws IOException{
    byte[] data;
    try(InputStream in=resolver.openInputStream(uri)){data=Backup.read(in,16000000);}
    Bitmap bmp;
    try{
      if(Build.VERSION.SDK_INT>=28){
        bmp=ImageDecoder.decodeBitmap(ImageDecoder.createSource(java.nio.ByteBuffer.wrap(data)),(dec,info,src)->{
          int w=info.getSize().getWidth(),h=info.getSize().getHeight();
          if(!Guard.dimensions(w,h)||info.isAnimated())throw new IllegalArgumentException();
          dec.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
          dec.setTargetSampleSize(Math.max(1,(Math.max(w,h)+719)/720));
        });
      }else{
        BitmapFactory.Options opts=new BitmapFactory.Options();
        opts.inJustDecodeBounds=true;BitmapFactory.decodeByteArray(data,0,data.length,opts);
        if(!Guard.dimensions(opts.outWidth,opts.outHeight))throw new IOException();
        int high=Math.max(opts.outWidth,opts.outHeight);
        opts.inSampleSize=1;while(high/opts.inSampleSize>720)opts.inSampleSize*=2;
        opts.inJustDecodeBounds=false;
        bmp=BitmapFactory.decodeByteArray(data,0,data.length,opts);
      }
    }finally{Arrays.fill(data,(byte)0);}
    if(bmp==null)throw new IOException();
    try{
      ByteArrayOutputStream out=new ByteArrayOutputStream();
      if(bmp.getWidth()>1440||bmp.getHeight()>1440||!bmp.compress(Bitmap.CompressFormat.JPEG,82,out)||out.size()>1000000)throw new IOException();
      return out.toByteArray();
    }finally{bmp.recycle();}
  }
}
