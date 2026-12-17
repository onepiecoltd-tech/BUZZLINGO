package com.buzzlingo.widget;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.*;
import java.util.*;

final class Bookmarks {
    static final String FORMAT="buzzlingo-widget-bookmarks-v1";
    static final long LIMIT=4102444800000L;
    private final Context context;
    private final SharedPreferences prefs;
    private String owner="";
    Bookmarks(Context c){context=c;prefs=c.getSharedPreferences("widget",0);}
    synchronized void useOwner(String uid){owner=uid==null?"":uid;}
    synchronized String owner(){return owner;}
    private String key(String uid){return uid.isEmpty()?"bookmarks.v1":"bookmarks.account."+uid;}
    private String pendingKey(String uid){return "bookmarks.pending."+uid;}
    private JSONObject records(String uid) throws Exception {
        JSONObject records=new JSONObject(prefs.getString(key(uid),"{}"));
        if(uid.isEmpty()){
            Map<String,?> legacy=prefs.getAll();
            for(JSONObject word:Catalog.load(context)){
                String id=word.getString("id");
                if(!records.has(id)&&Boolean.TRUE.equals(legacy.get("saved."+id)))
                    records.put(id,new JSONObject().put("at",0L).put("saved",true));
            }
        }
        return records;
    }
    private JSONObject pending(String uid)throws Exception{return new JSONObject(prefs.getString(pendingKey(uid),"{}"));}
    static boolean validId(String id){
        if(id==null||!id.matches("L[1-7]-[0-9]{4}"))return false;
        int[] sizes={500,772,973,1000,1071,1140,5636};
        int n=Integer.parseInt(id.substring(3));
        return n>=1&&n<=sizes[id.charAt(1)-'1'];
    }
    private static JSONObject validate(String id,JSONObject e)throws Exception {
        if(!validId(id)||e==null)throw new JSONException("Invalid bookmark");
        Object time=e.get("at"),flag=e.get("saved");
        if(!(time instanceof Number)||!(flag instanceof Boolean))throw new JSONException("Invalid bookmark");
        double n=((Number)time).doubleValue();long at=((Number)time).longValue();
        if(n!=at||at<0||at>LIMIT)throw new JSONException("Invalid timestamp");
        return new JSONObject().put("at",at).put("saved",flag);
    }
    private static boolean newer(JSONObject e,JSONObject old)throws Exception{
        return old==null||newer(e.getLong("at"),e.getBoolean("saved"),old.getLong("at"),old.getBoolean("saved"));
    }
    static boolean newer(long incomingAt,boolean incomingSaved,long oldAt,boolean oldSaved){
        return incomingAt>oldAt||(incomingAt==oldAt&&!incomingSaved&&oldSaved);
    }
    private void persist(String uid,JSONObject all,JSONObject pending)throws Exception{
        SharedPreferences.Editor editor=prefs.edit().putString(key(uid),all.toString());
        if(!uid.isEmpty())editor.putString(pendingKey(uid),pending.toString());
        if(!editor.commit())throw new java.io.IOException("Storage unavailable");
    }
    synchronized boolean saved(String id)throws Exception{JSONObject e=records(owner).optJSONObject(id);return e!=null&&e.getBoolean("saved");}
    synchronized void toggle(String id)throws Exception{
        JSONObject all=records(owner),old=all.optJSONObject(id);
        long at=Math.max(System.currentTimeMillis(),old==null?0:old.getLong("at")+1);
        JSONObject e=validate(id,new JSONObject().put("at",at).put("saved",old==null||!old.getBoolean("saved")));
        JSONObject queue=pending(owner);all.put(id,e);if(!owner.isEmpty())queue.put(id,e);
        persist(owner,all,queue);
    }
    synchronized List<JSONObject> savedWords()throws Exception{
        JSONObject all=records(owner);List<JSONObject> result=new ArrayList<>();
        for(JSONObject word:Catalog.load(context)){
            JSONObject e=all.optJSONObject(word.getString("id"));if(e!=null&&e.getBoolean("saved"))result.add(word);
        }return result;
    }
    synchronized String exportText()throws Exception{
        JSONObject all=records(owner);JSONArray list=new JSONArray();
        for(Iterator<String> i=all.keys();i.hasNext();){String id=i.next();JSONObject e=all.getJSONObject(id);list.put(new JSONObject().put("id",id).put("at",e.getLong("at")).put("saved",e.getBoolean("saved")));}
        return new JSONObject().put("format",FORMAT).put("bookmarks",list).toString();
    }
    synchronized int importText(String text)throws Exception{
        if(text.length()>1500000)throw new JSONException("Invalid size");
        JSONObject data=new JSONObject(text);JSONArray list=data.getJSONArray("bookmarks");
        if(!FORMAT.equals(data.getString("format"))||list.length()>11092)throw new JSONException("Invalid format");
        JSONObject incoming=new JSONObject();
        for(int i=0;i<list.length();i++){JSONObject e=list.getJSONObject(i);String id=e.getString("id");if(incoming.has(id))throw new JSONException("Duplicate");incoming.put(id,validate(id,e));}
        JSONObject all=records(owner),queue=pending(owner);int changed=0;
        for(Iterator<String> i=incoming.keys();i.hasNext();){String id=i.next();JSONObject e=incoming.getJSONObject(id);if(newer(e,all.optJSONObject(id))){all.put(id,e);if(!owner.isEmpty())queue.put(id,e);changed++;}}
        if(changed>0)persist(owner,all,queue);return changed;
    }
    synchronized JSONObject snapshotPending(String uid)throws Exception{
        if(uid.isEmpty()||!uid.equals(owner))throw new SecurityException("Account changed");
        return pending(uid);
    }
    synchronized void acceptRemote(String uid,JSONObject sent,JSONObject remote)throws Exception{
        if(uid.isEmpty()||!uid.equals(owner))throw new SecurityException("Account changed");
        if(remote.length()>11092)throw new JSONException("Invalid response");
        JSONObject all=records(uid),queue=pending(uid);
        for(Iterator<String> i=remote.keys();i.hasNext();){
            String id=i.next();JSONObject e=validate(id,remote.getJSONObject(id));
            if(newer(e,all.optJSONObject(id)))all.put(id,e);
        }
        for(Iterator<String> i=sent.keys();i.hasNext();){
            String id=i.next();JSONObject current=queue.optJSONObject(id),submitted=sent.getJSONObject(id),ack=remote.optJSONObject(id);
            // A later local edit during the request remains queued; never acknowledge a missing/older server state.
            if(current!=null&&current.getLong("at")==submitted.getLong("at")&&current.getBoolean("saved")==submitted.getBoolean("saved")&&ack!=null&&!newer(submitted,ack))queue.remove(id);
        }
        persist(uid,all,queue);
    }
}
