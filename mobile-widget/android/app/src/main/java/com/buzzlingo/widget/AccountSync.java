package com.buzzlingo.widget;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import org.json.JSONObject;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;

final class AccountSync {
    interface Listener{void changed(String status,boolean signedIn);}
    private static AccountSync instance;
    static synchronized AccountSync get(Context c){if(instance==null)instance=new AccountSync(c.getApplicationContext());return instance;}
    final Bookmarks bookmarks;
    private final SessionVault vault;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final Handler main=new Handler(Looper.getMainLooper());
    private final String url,key;
    private volatile JSONObject session;
    private volatile String status="Chưa đăng nhập";
    private volatile Listener listener;
    private boolean queued;
    private AccountSync(Context context){
        bookmarks=new Bookmarks(context);vault=new SessionVault(context);
        String u="",k="";
        try(InputStream in=context.getAssets().open("shared/cloud.json")){
            JSONObject conf=new JSONObject(read(in,20000));u=conf.getString("url");k=conf.getString("key");
            URL endpoint=new URL(u);
            if(!"https".equals(endpoint.getProtocol())||!endpoint.getHost().endsWith(".supabase.co")||endpoint.getUserInfo()!=null||endpoint.getPort()!=-1||!endpoint.getPath().isEmpty()||endpoint.getQuery()!=null||endpoint.getRef()!=null)throw new SecurityException();
        }catch(Exception e){u="";k="";}
        url=u;key=k;
        try{session=vault.read();if(session!=null){bookmarks.useOwner(uid(session));status="Đã đăng nhập · chờ đồng bộ";}}
        catch(Exception e){session=null;vault.clear();}
    }
    private static String uid(JSONObject s)throws Exception{
        String id=s.getJSONObject("user").getString("id");
        if(!id.matches("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"))throw new SecurityException();
        return id.toLowerCase(java.util.Locale.ROOT);
    }
    boolean signedIn(){return session!=null;}
    void listen(Listener callback){listener=callback;emit(status);}
    void unlisten(Listener callback){if(listener==callback)listener=null;}
    private void emit(String message){status=message;main.post(()->{Listener target=listener;if(target!=null)target.changed(status,signedIn());});}
    private static String read(InputStream stream,int limit)throws IOException{
        ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] buf=new byte[8192];int n;
        while((n=stream.read(buf))!=-1){if(out.size()+n>limit)throw new IOException("Response too large");out.write(buf,0,n);}
        return new String(out.toByteArray(),StandardCharsets.UTF_8);
    }
    private static final class HttpError extends IOException {final int code; HttpError(int code){this.code=code;}}
    private JSONObject request(String path,JSONObject body,String token)throws Exception{
        if(url.isEmpty()||key.isEmpty())throw new IOException("Cloud disabled");
        HttpsURLConnection c=(HttpsURLConnection)new URL(url+path).openConnection();
        c.setInstanceFollowRedirects(false);c.setConnectTimeout(12000);c.setReadTimeout(15000);
        try{
            c.setRequestMethod("POST");c.setRequestProperty("apikey",key);c.setRequestProperty("Content-Type","application/json");
            if(token!=null)c.setRequestProperty("Authorization","Bearer "+token);
            c.setDoOutput(true);byte[] bytes=body.toString().getBytes(StandardCharsets.UTF_8);
            c.setFixedLengthStreamingMode(bytes.length);
            try(OutputStream output=c.getOutputStream()){output.write(bytes);}
            int code=c.getResponseCode();if(code<200||code>=300)throw new HttpError(code);
            try(InputStream in=c.getInputStream()){String result=read(in,1500000);return result.isEmpty()?new JSONObject():new JSONObject(result);}
        }finally{c.disconnect();}
    }
    private void keep(JSONObject next,String expected)throws Exception{
        String id=uid(next);
        if(expected!=null&&!expected.equals(id))throw new SecurityException("Account mismatch");
        if(next.getString("access_token").isEmpty()||next.getString("refresh_token").isEmpty())throw new SecurityException();
        JSONObject secure=new JSONObject().put("access_token",next.getString("access_token")).put("refresh_token",next.getString("refresh_token"))
            .put("expires_at",next.optLong("expires_at",System.currentTimeMillis()/1000+next.optLong("expires_in",3600))).put("user",new JSONObject().put("id",id));
        vault.save(secure);session=secure;bookmarks.useOwner(id);
    }
    private String token(boolean force)throws Exception{
        JSONObject current=session;if(current==null)throw new SecurityException();
        if(!force&&current.getLong("expires_at")>System.currentTimeMillis()/1000+60)return current.getString("access_token");
        try{
            JSONObject next=request("/auth/v1/token?grant_type=refresh_token",new JSONObject().put("refresh_token",current.getString("refresh_token")),null);
            keep(next,uid(current));return session.getString("access_token");
        }catch(HttpError e){if(e.code==400||e.code==401){clear();}throw e;}
    }
    void signIn(String email,String password){
        if(signedIn()||url.isEmpty()){emit("Chưa cấu hình hoặc đã đăng nhập.");return;}
        worker.execute(()->{
            if(signedIn())return;
            emit("Đang đăng nhập…");
            try{
                JSONObject result=request("/auth/v1/token?grant_type=password",new JSONObject().put("email",email.trim()).put("password",password),null);
                keep(result,null);emit("Đã đăng nhập · đang đồng bộ");syncNow();
            }catch(HttpError e){emit(e.code==400||e.code==401?"Đăng nhập không thành công. Kiểm tra tài khoản.":"Máy chủ chưa sẵn sàng.");}
            catch(Exception e){emit("Không đăng nhập được. Kiểm tra mạng hoặc cấu hình.");}
        });
    }
    // UI invokes after save/import, on foreground, and at most every five minutes while visible.
    void sync(){
        if(!signedIn())return;
        synchronized(this){if(queued)return;queued=true;}
        worker.execute(()->{synchronized(this){queued=false;}syncNow();});
    }
    private void syncNow(){
        if(!signedIn())return;
        try{
            String id=uid(session);JSONObject sent=bookmarks.snapshotPending(id);
            JSONObject body=new JSONObject().put("p_bookmarks",sent);emit("Đang đồng bộ từ đã lưu…");
            JSONObject response;
            try{response=request("/rest/v1/rpc/merge_widget_bookmarks",body,token(false));}
            catch(HttpError e){if(e.code!=401)throw e;response=request("/rest/v1/rpc/merge_widget_bookmarks",body,token(true));}
            bookmarks.acceptRemote(id,sent,response);emit("Đã đồng bộ từ đã lưu");
        }catch(HttpError e){
            if(e.code==404)emit("Máy chủ chưa cài migration widget. Từ đã lưu vẫn trên máy.");
            else emit(signedIn()?"Chưa đồng bộ được. Sẽ thử lại khi mở ứng dụng.":"Phiên đã hết hạn. Đăng nhập lại để đồng bộ.");
        }catch(Exception e){emit("Chưa đồng bộ được. Dữ liệu vẫn lưu trên máy.");}
    }
    private void clear(){session=null;vault.clear();bookmarks.useOwner("");}
    void signOut(){
        worker.execute(()->{
            if(session==null)return;
            try{request("/auth/v1/logout?scope=local",new JSONObject(),session.getString("access_token"));}catch(Exception ignored){}
            clear();emit("Đã đăng xuất · từ chưa đồng bộ giữ riêng cho tài khoản cũ");
        });
    }
}
