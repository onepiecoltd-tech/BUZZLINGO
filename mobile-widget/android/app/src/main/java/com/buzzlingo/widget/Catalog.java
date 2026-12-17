package com.buzzlingo.widget;

import android.content.Context;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

final class Catalog {
    static final String[] BANDS = {"all","1","2","3","4","5","6","7-9"};
    private static List<JSONObject> words;
    static synchronized List<JSONObject> load(Context c) throws Exception {
        if (words != null) return words;
        try (InputStream in = c.getAssets().open("shared/catalog.json"); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192]; int read;
            while ((read = in.read(buf)) != -1) out.write(buf,0,read);
            JSONArray array = new JSONArray(new String(out.toByteArray(), StandardCharsets.UTF_8));
            ArrayList<JSONObject> result = new ArrayList<>();
            for (int i=0;i<array.length();i++) result.add(array.getJSONObject(i));
            if(result.size()!=11092) throw new IOException("Incomplete catalogue");
            return words = result;
        }
    }
    static String band(Context c) { return c.getSharedPreferences("widget",0).getString("band","all"); }
    static long hour() { return System.currentTimeMillis()/3600000L; }
    static JSONObject current(Context c, long hour) throws Exception {
        ArrayList<JSONObject> pool = new ArrayList<>(); String band=band(c);
        for(JSONObject word:load(c)) if(band.equals("all") || band.equals(word.getString("band"))) pool.add(word);
        if(pool.isEmpty()) throw new IOException("Invalid HSK band");
        return pool.get((int)Math.floorMod(hour,(long)pool.size()));
    }
    static JSONObject find(Context c,String id) throws Exception {
        for(JSONObject word:load(c)) if(word.getString("id").equals(id)) return word;
        return null;
    }
}
