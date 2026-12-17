package com.buzzlingo.widget;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.*;
import java.util.*;

final class Bookmarks {
    static final String FORMAT="buzzlingo-widget-bookmarks-v1";
    private static final long LIMIT=4102444800000L;
    private final Context context;
    private final SharedPreferences prefs;
    Bookmarks(Context c){context=c;prefs=c.getSharedPreferences("widget",0);}
    private JSONObject records() throws Exception {
        JSONObject records=new JSONObject(prefs.getString("bookmarks.v1","{}"));
        // Old PR17 booleans have no trustworthy timestamp. Preserve saves, not unknown removals.
        Map<String,?> legacy=prefs.getAll();
        for(JSONObject word:Catalog.load(context)){
            String id=word.getString("id");
            if(!records.has(id)&&Boolean.TRUE.equals(legacy.get("saved."+id))){
                records.put(id,new JSONObject().put("at",0L).put("saved",true));
            }
        }
        return records;
    }
    boolean saved(String id) throws Exception {JSONObject e=records().optJSONObject(id);return e!=null&&e.getBoolean("saved");}
    void toggle(String id) throws Exception {
        JSONObject all=records(),old=all.optJSONObject(id);
        long at=Math.max(System.currentTimeMillis(),old==null?0:old.getLong("at")+1);
        if(at>LIMIT)throw new JSONException("Ngày giờ thiết bị không hợp lệ.");
        all.put(id,new JSONObject().put("at",at).put("saved",old==null||!old.getBoolean("saved")));
        persist(all);
    }
    List<JSONObject> savedWords() throws Exception {
        JSONObject all=records();List<JSONObject> result=new ArrayList<>();
        for(JSONObject word:Catalog.load(context)){
            JSONObject e=all.optJSONObject(word.getString("id"));if(e!=null&&e.getBoolean("saved"))result.add(word);
        }
        return result;
    }
    String exportText() throws Exception {
        JSONObject all=records();JSONArray list=new JSONArray();
        for(Iterator<String> i=all.keys();i.hasNext();){String id=i.next();JSONObject e=all.getJSONObject(id);list.put(new JSONObject().put("id",id).put("at",e.getLong("at")).put("saved",e.getBoolean("saved")));}
        return new JSONObject().put("format",FORMAT).put("bookmarks",list).toString();
    }
    int importText(String text) throws Exception {
        if(text.length()>1500000)throw new JSONException("Dữ liệu quá lớn.");
        JSONObject data=new JSONObject(text);JSONArray list=data.getJSONArray("bookmarks");
        if(!FORMAT.equals(data.getString("format"))||list.length()>11092)throw new JSONException("Sai định dạng.");
        Set<String> allowed=new HashSet<>(),seen=new HashSet<>();
        for(JSONObject word:Catalog.load(context))allowed.add(word.getString("id"));
        JSONObject all=records();int changed=0;
        for(int i=0;i<list.length();i++){
            JSONObject e=list.getJSONObject(i);String id=e.getString("id");
            Object time=e.get("at"),flag=e.get("saved");
            if(!allowed.contains(id)||!seen.add(id)||!(time instanceof Number)||!(flag instanceof Boolean))throw new JSONException("Mã từ không hợp lệ.");
            double n=((Number)time).doubleValue();long at=((Number)time).longValue();
            if(n!=at||at<0||at>LIMIT)throw new JSONException("Thời điểm không hợp lệ.");
            boolean saved=(Boolean)flag;JSONObject old=all.optJSONObject(id);
            if(old==null||at>old.getLong("at")||(at==old.getLong("at")&&!saved&&old.getBoolean("saved"))){all.put(id,new JSONObject().put("at",at).put("saved",saved));changed++;}
        }
        if(changed>0)persist(all);return changed;
    }
    private void persist(JSONObject all) throws Exception {
        if(!prefs.edit().putString("bookmarks.v1",all.toString()).commit())throw new java.io.IOException("Không lưu được dữ liệu.");
    }
}
