package app.pawdiary.mobile;

import android.content.Context;
import android.graphics.Bitmap;
import android.webkit.*;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

/** Configures the packaged WebView origin independently of Android file operations. */
final class DiaryWebView {
    interface Lifecycle {
        void starting(WebView view,String url);
        void finished(WebView view,String url);
        void rendererLost();
    }

    private DiaryWebView(){}
    static void configure(WebView web,Lifecycle lifecycle){
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings settings=web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setGeolocationEnabled(false);
        settings.setDomStorageEnabled(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
                return localResource(view.getContext(),request);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){return true;}
            @Override public boolean shouldOverrideUrlLoading(WebView view,String url){return true;}
            @Override public void onPageStarted(WebView view,String url,Bitmap icon){lifecycle.starting(view,url);}
            @Override public void onPageFinished(WebView view,String url){lifecycle.finished(view,url);}
            @Override public boolean onRenderProcessGone(WebView view,RenderProcessGoneDetail detail){
                lifecycle.rendererLost();
                return true;
            }
        });
    }

    private static WebResourceResponse localResource(Context context,WebResourceRequest request){
        String url=request.getUrl().toString(),mime=Guard.mime(url,request.isForMainFrame(),request.getMethod());
        if(mime!=null)try{
            WebResourceResponse resource=new WebResourceResponse(mime,mime.equals("font/ttf")?null:"UTF-8",
                context.getAssets().open(url.substring(Guard.BASE.length())));
            Map<String,String> headers=new HashMap<>();
            headers.put("X-Content-Type-Options","nosniff");
            headers.put("Cache-Control","no-store");
            headers.put("Content-Security-Policy","frame-ancestors 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'");
            resource.setResponseHeaders(headers);
            return resource;
        }catch(IOException e){Diagnostics.report(context,"asset",e);}
        return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",null,new ByteArrayInputStream(new byte[0]));
    }
}
