package dev.sabathia.jarvis;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BlurMaskFilter;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.DashPathEffect;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.os.Bundle;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;

/**
 * 4x1 날씨 위젯 '해의 궤적'. 디자인 시안(claude.ai 아티팩트 '안드로이드 날씨 위젯 시안' StripArc)을
 * Canvas로 그대로 그려 ImageView에 넣는다. 좌표는 시안과 같은 단위(368x96 기준 dp).
 * 날씨는 Open-Meteo(키 없음), 위치는 서울 종로 고정. 30분마다 갱신, 누르면 새로고침.
 */
public class WeatherWidget extends AppWidgetProvider {

    private static final String URL_API = "https://api.open-meteo.com/v1/forecast"
            + "?latitude=37.57&longitude=126.98"
            + "&current=temperature_2m,weather_code"
            + "&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset"
            + "&timezone=Asia%2FSeoul&forecast_days=3";
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");
    private static final String PREFS = "weather_widget";

    private static Typeface thin, light;

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        refresh(ctx, mgr, ids, true);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, Bundle options) {
        refresh(ctx, mgr, new int[]{id}, false);
    }

    private void refresh(Context ctx, AppWidgetManager mgr, int[] ids, boolean fetch) {
        final PendingResult pr = goAsync();
        final Context app = ctx.getApplicationContext();
        new Thread(() -> {
            try {
                SharedPreferences sp = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                String json = sp.getString("json", null);
                if (fetch || json == null) {
                    try {
                        json = download();
                        sp.edit().putString("json", json).apply();
                    } catch (Exception ignored) { /* 캐시로 그린다 */ }
                }
                Weather w = Weather.parse(json);
                for (int id : ids) draw(app, mgr, id, w);
            } finally {
                pr.finish();
            }
        }).start();
    }

    private static String download() throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(URL_API).openConnection();
        c.setConnectTimeout(6000);
        c.setReadTimeout(6000);
        try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream(), "UTF-8"))) {
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = r.readLine()) != null) sb.append(line);
            return sb.toString();
        } finally {
            c.disconnect();
        }
    }

    private static void draw(Context ctx, AppWidgetManager mgr, int id, Weather w) {
        Bundle o = mgr.getAppWidgetOptions(id);
        int wDp = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 320);
        int hDp = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 96);
        if (wDp < 120) wDp = 320;
        if (hDp < 40) hDp = 96;
        float density = ctx.getResources().getDisplayMetrics().density;

        Bitmap bmp = render(ctx, wDp, hDp, density, w);
        RemoteViews rv = new RemoteViews(ctx.getPackageName(), R.layout.widget_weather);
        rv.setImageViewBitmap(R.id.img, bmp);
        rv.setContentDescription(R.id.img, w == null ? "날씨" : w.temp + " " + w.cond);

        Intent i = new Intent(ctx, WeatherWidget.class);
        i.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, mgr.getAppWidgetIds(new ComponentName(ctx, WeatherWidget.class)));
        rv.setOnClickPendingIntent(R.id.root, PendingIntent.getBroadcast(ctx, 0, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        mgr.updateAppWidget(id, rv);
    }

    // ---------- 그리기 ----------

    static Bitmap render(Context ctx, int wDp, int hDp, float density, Weather w) {
        loadFonts(ctx);
        int pw = Math.round(wDp * density), ph = Math.round(hDp * density);
        Bitmap bmp = Bitmap.createBitmap(pw, ph, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bmp);

        // 시안 단위: 높이 96. 위젯이 더 낮으면 줄이고, 더 높으면 가운데에 둔다.
        float k = Math.min(1f, hDp / 96f);
        c.scale(density * k, density * k);
        float W = wDp / k, H = hDp / k, oy = (H - 96f) / 2f;

        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float r = Math.min(28f, H / 2f);
        RectF card = new RectF(0.5f, 0.5f, W - 0.5f, H - 0.5f);
        p.setColor(0xFF111111);
        c.drawRoundRect(card, r, r, p);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(1f);
        p.setColor(Color.argb(18, 255, 255, 255));
        c.drawRoundRect(card, r, r, p);
        p.setStyle(Paint.Style.FILL);

        Path clip = new Path();
        clip.addRoundRect(card, r, r, Path.Direction.CW);
        c.save();
        c.clipPath(clip);

        // 왼쪽: 기온 + 날씨
        float top = oy + (96f - 67f) / 2f;
        Paint t = new Paint(Paint.ANTI_ALIAS_FLAG);
        t.setTypeface(thin);
        t.setTextSize(46f);
        t.setLetterSpacing(-1.5f / 46f);
        t.setColor(0xFFF2F2F2);
        c.drawText(w == null ? "—" : w.temp, 24f, top + 46f * 0.87f, t);

        Paint s = new Paint(Paint.ANTI_ALIAS_FLAG);
        s.setTypeface(light);
        s.setTextSize(13f);
        s.setLetterSpacing(0.3f / 13f);
        float sy = top + 63.3f;
        if (w != null) {
            s.setColor(0xFF9B9B9B);
            String a = w.cond + " ";
            c.drawText(a, 24f, sy, s);
            float x = 24f + s.measureText(a);
            s.setColor(0xFF6F6F6F);
            c.drawText("·", x, sy, s);
            x += s.measureText("· ");
            s.setColor(0xFF9B9B9B);
            c.drawText(w.hi + " / " + w.lo, x, sy, s);
        } else {
            s.setColor(0xFF9B9B9B);
            c.drawText("no data", 24f, sy, s);
        }

        // 오른쪽: 해의 궤적 (시안의 svg 176x48 + 시각 줄)
        float x0 = W - 1f - 18f - 176f, y0 = oy + 15f;
        c.save();
        c.translate(x0, y0);
        drawArc(c, w);
        c.restore();

        if (w != null) {
            Paint l = new Paint(Paint.ANTI_ALIAS_FLAG);
            l.setTypeface(light);
            l.setTextSize(11f);
            l.setColor(0xFFA3A3A3);
            l.setShadowLayer(5f, 0, 0, 0xFF111111);
            float ly = y0 + 48f + 2f + 12f;
            if (!w.leftLabel.isEmpty()) c.drawText(w.leftLabel, x0, ly, l);
            l.setTextAlign(Paint.Align.RIGHT);
            c.drawText(w.rightLabel, x0 + 176f, ly, l);
        }
        c.restore();
        return bmp;
    }

    private static void drawArc(Canvas c, Weather w) {
        boolean night = w == null || w.night;
        float t = night ? 0.5f : w.progress;
        float[] P0 = {8, 42}, P1 = {88, -12}, P2 = {168, 42};
        float[] Q1 = lerp(P0, P1, t), B = lerp(Q1, lerp(P1, P2, t), t);
        float sx = B[0], sy = B[1];
        float lowSun = night ? 0 : 1 - Math.min(1, (42 - sy) / 30f);

        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        // 지평선
        p.setStrokeWidth(1f);
        p.setColor(0xFF262626);
        c.drawLine(0, 42, 176, 42, p);
        float at = Math.max(0.001f, Math.min(0.999f, sx / 176f));
        p.setShader(new LinearGradient(0, 0, 176, 0,
                new int[]{0x00FFFFFF, Color.argb(Math.round(255 * (0.15f + lowSun * 0.7f)), 255, 255, 255), 0x00FFFFFF},
                new float[]{0, at, 1}, Shader.TileMode.CLAMP));
        c.drawLine(0, 42, 176, 42, p);
        p.setShader(null);

        // 점선 궤도
        Path arc = new Path();
        arc.moveTo(P0[0], P0[1]);
        arc.quadTo(P1[0], P1[1], P2[0], P2[1]);
        Paint d = new Paint(Paint.ANTI_ALIAS_FLAG);
        d.setStyle(Paint.Style.STROKE);
        d.setStrokeWidth(1.2f);
        d.setStrokeCap(Paint.Cap.ROUND);
        d.setColor(0xFF3A3A3A);
        d.setPathEffect(new DashPathEffect(new float[]{1.5f, 4.5f}, 0));
        c.drawPath(arc, d);

        // 지나온 길
        if (!night && t > 0.001f) {
            Path done = new Path();
            done.moveTo(P0[0], P0[1]);
            done.quadTo(Q1[0], Q1[1], B[0], B[1]);
            Paint tr = new Paint(Paint.ANTI_ALIAS_FLAG);
            tr.setStyle(Paint.Style.STROKE);
            tr.setStrokeWidth(1.4f);
            tr.setStrokeCap(Paint.Cap.ROUND);
            tr.setShader(new LinearGradient(8, 0, Math.max(9, sx), 0, 0x0FFFFFFF, 0xFFFFFFFF, Shader.TileMode.CLAMP));
            c.drawPath(done, tr);
        }

        if (!night) {
            // 빛살 4개
            Paint sp = new Paint(Paint.ANTI_ALIAS_FLAG);
            sp.setColor(Color.argb(140, 255, 255, 255));
            sp.setMaskFilter(new BlurMaskFilter(0.6f, BlurMaskFilter.Blur.NORMAL));
            spike(c, sp, sx, sy, 62, 30, 0.5f);
            spike(c, sp, sx, sy, 118, 30, 0.5f);
            spike(c, sp, sx, sy, 28, 18, 0.35f);
            spike(c, sp, sx, sy, 152, 18, 0.35f);
            // 렌즈 반사
            float cx = 88, cy = 24;
            Paint g = new Paint(Paint.ANTI_ALIAS_FLAG);
            g.setColor(Color.argb(26, 255, 255, 255));
            c.drawCircle(cx + (cx - sx) * 0.35f, cy + (cy - sy) * 0.35f, 2.6f, g);
            g.setColor(Color.argb(10, 255, 255, 255));
            float g2x = cx + (cx - sx) * 0.8f, g2y = cy + (cy - sy) * 0.8f;
            c.drawCircle(g2x, g2y, 6f, g);
            g.setStyle(Paint.Style.STROKE);
            g.setStrokeWidth(0.6f);
            g.setColor(Color.argb(26, 255, 255, 255));
            c.drawCircle(g2x, g2y, 6f, g);
            g.setStyle(Paint.Style.FILL);
            g.setColor(Color.argb(15, 255, 255, 255));
            c.drawCircle(cx + (cx - sx) * 1.25f, cy + (cy - sy) * 1.25f, 3.6f, g);
        }

        // 가로 빛줄기
        float half = night ? 26 : 44 + lowSun * 26;
        Paint st = new Paint(Paint.ANTI_ALIAS_FLAG);
        st.setShader(new LinearGradient(sx - half, 0, sx + half, 0,
                new int[]{0x00FFFFFF, 0xF2FFFFFF, 0x00FFFFFF}, new float[]{0, 0.5f, 1}, Shader.TileMode.CLAMP));
        c.drawRect(sx - half, sy - 0.45f, sx + half, sy + 0.45f, st);

        // 해(달) 원반: 지평선 아래는 잘라 반쯤 잠기게
        int tint = night ? 0xDFE8FF : 0xFFF6EA;
        float coreR = night ? 7 : 10;
        Paint core = new Paint(Paint.ANTI_ALIAS_FLAG);
        core.setShader(new RadialGradient(sx, sy, coreR,
                new int[]{0xFFFFFFFF, 0xFFFFFFFF, (0x8C << 24) | tint, tint},
                new float[]{0, 0.32f, 0.5f, 1}, Shader.TileMode.CLAMP));
        c.save();
        c.clipRect(-200, -200, 376, 42.5f);
        c.drawCircle(sx, sy, coreR, core);
        c.restore();
    }

    private static void spike(Canvas c, Paint p, float x, float y, float deg, float len, float hw) {
        Path s = new Path();
        s.moveTo(0, -hw);
        s.lineTo(len, 0);
        s.lineTo(0, hw);
        s.lineTo(-len, 0);
        s.close();
        c.save();
        c.translate(x, y);
        c.rotate(deg);
        c.drawPath(s, p);
        c.restore();
    }

    private static float[] lerp(float[] a, float[] b, float k) {
        return new float[]{a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k};
    }

    private static void loadFonts(Context ctx) {
        if (thin != null) return;
        try {
            thin = Typeface.createFromAsset(ctx.getAssets(), "fonts/Outfit-200.ttf");
            light = Typeface.createFromAsset(ctx.getAssets(), "fonts/Outfit-300.ttf");
        } catch (Exception e) {
            thin = Typeface.create("sans-serif-thin", Typeface.NORMAL);
            light = Typeface.create("sans-serif-light", Typeface.NORMAL);
        }
    }

    // ---------- 날씨 ----------

    static class Weather {
        String temp, cond, hi, lo, leftLabel, rightLabel;
        boolean night;
        float progress;

        static Weather parse(String json) {
            if (json == null) return null;
            try {
                JSONObject o = new JSONObject(json);
                JSONObject cur = o.getJSONObject("current");
                JSONObject daily = o.getJSONObject("daily");
                JSONArray days = daily.getJSONArray("time");
                ZonedDateTime now = ZonedDateTime.now(SEOUL);
                String today = LocalDate.now(SEOUL).toString();
                int i = 0;
                for (int j = 0; j < days.length(); j++) if (today.equals(days.getString(j))) i = j;

                Weather w = new Weather();
                w.temp = deg(cur.getDouble("temperature_2m"));
                w.cond = cond(cur.getInt("weather_code"));
                w.hi = deg(daily.getJSONArray("temperature_2m_max").getDouble(i));
                w.lo = deg(daily.getJSONArray("temperature_2m_min").getDouble(i));

                JSONArray rise = daily.getJSONArray("sunrise"), set = daily.getJSONArray("sunset");
                ZonedDateTime sr = LocalDateTime.parse(rise.getString(i)).atZone(SEOUL);
                ZonedDateTime ss = LocalDateTime.parse(set.getString(i)).atZone(SEOUL);
                if (now.isBefore(sr)) {
                    w.night = true;
                    w.leftLabel = "";
                    w.rightLabel = hm(rise.getString(i));
                } else if (now.isAfter(ss)) {
                    w.night = true;
                    w.leftLabel = "";
                    w.rightLabel = i + 1 < rise.length() ? hm(rise.getString(i + 1)) : hm(rise.getString(i));
                } else {
                    long total = ChronoUnit.SECONDS.between(sr, ss);
                    w.progress = total > 0 ? ChronoUnit.SECONDS.between(sr, now) / (float) total : 0.5f;
                    w.leftLabel = hm(rise.getString(i));
                    w.rightLabel = hm(set.getString(i));
                }
                return w;
            } catch (Exception e) {
                return null;
            }
        }

        static String deg(double v) {
            long n = Math.round(v);
            return (n < 0 ? "\u2212" : "") + Math.abs(n) + "°";
        }

        static String hm(String iso) {
            return iso.substring(iso.indexOf('T') + 1);
        }

        static String cond(int code) {
            if (code <= 1) return "clear";
            if (code <= 3) return "cloud";
            if (code == 45 || code == 48) return "fog";
            if (code >= 71 && code <= 77 || code == 85 || code == 86) return "snow";
            if (code >= 95) return "storm";
            return "rain";
        }
    }
}
