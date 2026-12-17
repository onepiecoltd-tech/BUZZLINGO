package com.buzzlingo.widget;

import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.content.res.AssetFileDescriptor;
import android.media.MediaPlayer;
import android.net.Uri;
import android.view.View;
import android.widget.*;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private JSONObject word;
    private Bookmarks bookmarks;
    private AccountSync cloud;
    private TextView cloudStatus;
    private Button account;
    private final android.os.Handler syncTimer=new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable periodic=new Runnable(){public void run(){if(cloud!=null)cloud.sync();syncTimer.postDelayed(this,300000);}};
    private final AccountSync.Listener cloudListener=(message,signedIn)->{
        cloudStatus.setText(message);account.setText(signedIn?"Đăng xuất BUZZLINGO":"Đăng nhập BUZZLINGO");render();
    };
    private MediaPlayer player;
    private TextView detail, status;
    private Button favorite;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        cloud=AccountSync.get(this);bookmarks=cloud.bookmarks;
        ScrollView scroll=new ScrollView(this); LinearLayout body=new LinearLayout(this);
        body.setOrientation(LinearLayout.VERTICAL); body.setPadding(36,48,36,48); scroll.setFillViewport(true); scroll.addView(body);
        body.setOnApplyWindowInsetsListener((v,insets)->{v.setPadding(36,48+insets.getSystemWindowInsetTop(),36,48+insets.getSystemWindowInsetBottom()); return insets;});
        setContentView(scroll);
        TextView header=new TextView(this); header.setText("BUZZLINGO • Bắp & Blu"); header.setTextSize(24); body.addView(header);
        TextView label=new TextView(this); label.setText("Cấp HSK trên widget"); body.addView(label);
        Spinner level=new Spinner(this);
        String[] labels={"Tất cả HSK","HSK 1","HSK 2","HSK 3","HSK 4","HSK 5","HSK 6","HSK 7–9"};
        ArrayAdapter<String> adapter=new ArrayAdapter<>(this,android.R.layout.simple_spinner_item,labels); adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item); level.setAdapter(adapter); body.addView(level);
        for(int i=0;i<Catalog.BANDS.length;i++) if(Catalog.BANDS[i].equals(Catalog.band(this))) level.setSelection(i);
        detail=new TextView(this); detail.setTextSize(24); body.addView(detail);
        Button listen=new Button(this); listen.setText("Nghe phát âm"); body.addView(listen); listen.setOnClickListener(v->play(1f));
        Button slow=new Button(this); slow.setText("Nghe chậm"); body.addView(slow); slow.setOnClickListener(v->play(.65f));
        favorite=new Button(this); body.addView(favorite); favorite.setOnClickListener(v->{if(word!=null)try{bookmarks.toggle(word.getString("id"));render();cloud.sync();}catch(Exception e){status.setText("Không lưu được từ.");}});
        status=new TextView(this); body.addView(status);
        cloudStatus=new TextView(this);body.addView(cloudStatus);
        account=new Button(this);body.addView(account);account.setOnClickListener(v->{
            if(cloud.signedIn())new android.app.AlertDialog.Builder(this).setTitle("Đăng xuất BUZZLINGO").setMessage("Từ chưa đồng bộ sẽ được giữ riêng cho tài khoản này.").setPositiveButton("Đăng xuất",(d,i)->cloud.signOut()).setNegativeButton("Hủy",null).show();
            else showSignIn();
        });
        Button sync=new Button(this);sync.setText("Đồng bộ ngay");body.addView(sync);sync.setOnClickListener(v->{if(cloud.signedIn())cloud.sync();else showSignIn();});
        Button list=new Button(this);list.setText("Ôn từ đã lưu");body.addView(list);list.setOnClickListener(v->showSaved());
        Button exchange=new Button(this);exchange.setText("Đồng bộ từ đã lưu");body.addView(exchange);exchange.setOnClickListener(v->showExchange());
        TextView hint=new TextView(this); hint.setText("Nhấn giữ màn hình chính → Widget → BUZZLINGO.\nBản ghi có sẵn offline. Giờ làm mới do Android quản lý."); body.addView(hint);
        Button credits=new Button(this); credits.setText("Nguồn dữ liệu HSK"); body.addView(credits); credits.setOnClickListener(v->{try(java.io.InputStream in=getAssets().open("shared/HSK-CARDS-CREDITS.txt")){java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream(); byte[] b=new byte[2048];int n;while((n=in.read(b))!=-1)out.write(b,0,n);new android.app.AlertDialog.Builder(this).setTitle("Nguồn dữ liệu").setMessage(out.toString("UTF-8")).setPositiveButton("Đóng",null).show();}catch(Exception e){status.setText("Không đọc được nguồn dữ liệu.");}});
        open(getIntent());
        level.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener(){
            public void onNothingSelected(AdapterView<?> parent){}
            public void onItemSelected(AdapterView<?> parent,View v,int position,long id){
                String band=Catalog.BANDS[position]; if(band.equals(Catalog.band(MainActivity.this)))return;
                stop();getSharedPreferences("widget",0).edit().putString("band",band).apply();open(null);GlassWidget.refresh(MainActivity.this);
            }
        });
    }
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);open(intent);}
    private void open(Intent intent) {
        try {
            Uri uri=intent==null?null:intent.getData();
            java.util.List<String> parts=uri==null?java.util.Collections.emptyList():uri.getPathSegments();
            word=parts.size()==3?Catalog.find(this,parts.get(0)):null;
            if(word==null)word=Catalog.current(this,Catalog.hour());render();
            if(parts.size()==3 && ("listen".equals(parts.get(1))||"slow".equals(parts.get(1)))) play("slow".equals(parts.get(1))?.65f:1f);
        }catch(Exception e){word=null;detail.setText("Không đọc được kho từ.");}
    }
    private void render(){
        if(word==null)return;
        detail.setText(word.optString("hanzi")+"\n"+word.optString("pinyin")+"\n"+word.optString("vi")+"\n\n"+word.optString("example")+"\n"+word.optString("translation"));
        try{favorite.setText(bookmarks.saved(word.getString("id"))?"★ Đã lưu từ":"☆ Lưu từ");}catch(Exception e){favorite.setText("☆ Lưu từ");}
    }
    private void showSignIn(){
        LinearLayout fields=new LinearLayout(this);fields.setOrientation(LinearLayout.VERTICAL);fields.setPadding(28,0,28,0);
        EditText email=new EditText(this);email.setHint("Email BUZZLINGO");email.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);email.setAutofillHints(View.AUTOFILL_HINT_EMAIL_ADDRESS);fields.addView(email);
        EditText password=new EditText(this);password.setHint("Mật khẩu");password.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);password.setAutofillHints(View.AUTOFILL_HINT_PASSWORD);fields.addView(password);
        android.app.AlertDialog dialog=new android.app.AlertDialog.Builder(this).setTitle("Đăng nhập tài khoản BUZZLINGO").setMessage("Dùng tài khoản web hiện tại. Từ đã lưu của khách được giữ riêng; nếu muốn gộp, xuất dữ liệu khách trước khi đăng nhập rồi nhập vào tài khoản.").setView(fields).setPositiveButton("Đăng nhập",null).setNegativeButton("Hủy",null).create();
        dialog.setOnShowListener(d->dialog.getButton(android.app.AlertDialog.BUTTON_POSITIVE).setOnClickListener(v->{
            String e=email.getText().toString().trim(),p=password.getText().toString();
            if(e.isEmpty()||p.isEmpty()){email.setError("Nhập email và mật khẩu.");return;}
            password.setText("");cloud.signIn(e,p);dialog.dismiss();
        }));dialog.show();
    }
    private void showSaved(){
        try{
            java.util.List<JSONObject> saved=bookmarks.savedWords();
            if(saved.isEmpty()){status.setText("Chưa có từ đã lưu.");return;}
            String[] labels=new String[saved.size()];
            for(int i=0;i<saved.size();i++){JSONObject w=saved.get(i);labels[i]=w.optString("hanzi")+" · "+w.optString("pinyin")+" · "+w.optString("vi");}
            new android.app.AlertDialog.Builder(this).setTitle("Từ đã lưu").setItems(labels,(dialog,index)->{stop();word=saved.get(index);render();}).setNegativeButton("Đóng",null).show();
        }catch(Exception e){status.setText("Không đọc được từ đã lưu.");}
    }
    private void showExchange(){
        EditText input=new EditText(this); input.setMinLines(5);input.setMaxLines(9);
        input.setHint("Dán dữ liệu từ BUZZLINGO web");input.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_FLAG_MULTI_LINE|android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        android.app.AlertDialog dialog=new android.app.AlertDialog.Builder(this).setTitle("Đồng bộ từ đã lưu").setMessage("Sao chép dữ liệu qua web hoặc dán dữ liệu đã xuất từ web. Chỉ trao đổi từ đã lưu.").setView(input).setPositiveButton("Nhập và gộp",null).setNeutralButton("Xuất dữ liệu",null).setNegativeButton("Đóng",null).create();
        dialog.setOnShowListener(v->{
            dialog.getButton(android.app.AlertDialog.BUTTON_NEUTRAL).setOnClickListener(b->{try{input.setText(bookmarks.exportText());input.selectAll();}catch(Exception e){input.setError("Không xuất được dữ liệu.");}});
            dialog.getButton(android.app.AlertDialog.BUTTON_POSITIVE).setOnClickListener(b->{
                try{int count=bookmarks.importText(input.getText().toString());render();cloud.sync();status.setText("Đã gộp "+count+" trạng thái từ.");dialog.dismiss();}
                catch(Exception e){input.setError("Dữ liệu không hợp lệ. Không có thay đổi.");}
            });
        });dialog.show();
    }
    private void play(float speed){
        if(word==null)return;stop();
        try(AssetFileDescriptor audio=getAssets().openFd("audio/"+word.getString("audio")+".mp3")){
            player=new MediaPlayer(); player.setDataSource(audio.getFileDescriptor(),audio.getStartOffset(),audio.getLength());
            player.prepare(); player.setPlaybackParams(player.getPlaybackParams().setSpeed(speed).setPitch(1f));
            player.setOnCompletionListener(p->{stop();status.setText("");});
            player.setOnErrorListener((p,w,e)->{stop();status.setText("Không phát được âm thanh.");return true;});
            player.start();status.setText("Đang phát…");
        }catch(Exception e){stop();status.setText("Không phát được bản ghi offline.");}
    }
    private void stop(){if(player!=null){player.release();player=null;}}
    @Override protected void onStart(){super.onStart();cloud.listen(cloudListener);syncTimer.removeCallbacks(periodic);syncTimer.post(periodic);}
    @Override protected void onStop(){syncTimer.removeCallbacks(periodic);cloud.unlisten(cloudListener);stop();super.onStop();}
}
