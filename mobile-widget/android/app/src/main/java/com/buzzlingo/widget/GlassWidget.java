package com.buzzlingo.widget;

import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.content.res.Configuration;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.widget.RemoteViews;
import org.json.JSONObject;

public abstract class GlassWidget extends AppWidgetProvider {
    abstract int layout();
    private PendingIntent action(Context c,int id,String word,String command) {
        Intent launch = new Intent(c,MainActivity.class).setData(Uri.parse("buzzlingo-widget://word/"+word+"/"+command+"/"+id));
        return PendingIntent.getActivity(c,0,launch,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    @Override public void onUpdate(Context c,AppWidgetManager manager,int[] ids) {
        for(int id:ids) {
            RemoteViews view = new RemoteViews(c.getPackageName(),layout());
            boolean dark = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
            view.setInt(R.id.glass,"setBackgroundResource", dark?R.drawable.glass_dark:R.drawable.glass_light);
            int ink=dark?0xfff3f7ff:0xff182a40;
            for(int field:new int[]{R.id.label,R.id.hanzi,R.id.pinyin,R.id.meaning,R.id.example,R.id.translation,R.id.listen,R.id.slow}) view.setTextColor(field,ink);
            try {
                long hour=Catalog.hour(); JSONObject w=Catalog.current(c,hour); String key=w.getString("id");
                view.setTextViewText(R.id.label,"BUZZLINGO · HSK "+w.getString("band"));
                view.setTextViewText(R.id.hanzi,w.getString("hanzi")); view.setTextViewText(R.id.pinyin,w.getString("pinyin"));
                view.setTextViewText(R.id.meaning,w.getString("vi")); view.setTextViewText(R.id.example,w.getString("example")); view.setTextViewText(R.id.translation,w.getString("translation"));
                try(java.io.InputStream image=c.getAssets().open("shared/"+(hour%2==0?"bap":"blu")+".png")){ view.setImageViewBitmap(R.id.mascot,BitmapFactory.decodeStream(image)); }
                view.setOnClickPendingIntent(R.id.glass,action(c,id,key,"open"));
                view.setOnClickPendingIntent(R.id.listen,action(c,id,key,"listen")); view.setOnClickPendingIntent(R.id.slow,action(c,id,key,"slow"));
            } catch(Exception e) {
                view.setTextViewText(R.id.hanzi,"BUZZLINGO"); view.setTextViewText(R.id.meaning,"Mở ứng dụng để tải lại từ.");
                view.setOnClickPendingIntent(R.id.glass,action(c,id,"current","open"));
            }
            manager.updateAppWidget(id,view);
        }
    }
    static void refresh(Context c) {
        AppWidgetManager m=AppWidgetManager.getInstance(c);
        for(GlassWidget w:new GlassWidget[]{new SmallWidget(),new MediumWidget(),new LargeWidget()}) w.onUpdate(c,m,m.getAppWidgetIds(new ComponentName(c,w.getClass())));
    }
}
