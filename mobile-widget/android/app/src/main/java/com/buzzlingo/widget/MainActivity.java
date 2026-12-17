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
    private MediaPlayer player;
    private TextView detail, status;
    private Button favorite;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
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
        favorite=new Button(this); body.addView(favorite); favorite.setOnClickListener(v->{if(word!=null){String key="saved."+word.optString("id"); var p=getSharedPreferences("widget",0); p.edit().putBoolean(key,!p.getBoolean(key,false)).apply(); render();}});
        status=new TextView(this); body.addView(status);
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
        favorite.setText(getSharedPreferences("widget",0).getBoolean("saved."+word.optString("id"),false)?"★ Đã lưu từ":"☆ Lưu từ");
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
    @Override protected void onStop(){stop();super.onStop();}
}
