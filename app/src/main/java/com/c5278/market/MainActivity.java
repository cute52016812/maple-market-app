package com.c5278.market;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * 5278神秘交易所：整個介面是 assets/index.html。
 * 頁面用「玩樂宇宙大解密」的網址當基底載入，所以頁面裡的程式可以像網站自己一樣
 * 直接讀 /data/... 的資料和物品圖示，也能用網站自己的即時來源。
 *
 * 技能書、卷軸讀官方交易所：頁面放一個看不見的 iframe，網址是
 * https://rebirth-maple.com/__5278/bridge.html，這裡把它換成 App 自帶的 assets/bridge.html。
 * 它跟官方網站同一個來源，可以讀官方的公開 API，再把結果傳回 App 頁面。
 */
public class MainActivity extends Activity {
    private static final String BASE_URL = "https://rebirth-market.vercel.app/app/";
    private static final String BRIDGE_HOST = "rebirth-maple.com";
    private static final String BRIDGE_PATH = "/__5278/bridge.html";
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window window = getWindow();
        window.setStatusBarColor(Color.parseColor("#FF5FA2"));   // 跟標題列的粉紅漸層接起來，狀態列圖示用白色
        window.setNavigationBarColor(Color.WHITE);
        window.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#FFF3F8"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);   // 關注清單、設定存在 localStorage
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);   // 官方網站的 iframe 要能帶它自己的 cookie
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;   // iframe（官方資料的橋）照常載入
                openExternal(request.getUrl());   // 頁面裡的連結一律用手機瀏覽器開
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if ("https".equals(u.getScheme()) && BRIDGE_HOST.equals(u.getHost()) && BRIDGE_PATH.equals(u.getPath())) {
                    try {
                        WebResourceResponse r = new WebResourceResponse("text/html", "UTF-8", getAssets().open("bridge.html"));
                        Map<String, String> h = new HashMap<>();
                        h.put("Cache-Control", "no-store");
                        r.setResponseHeaders(h);
                        return r;
                    } catch (IOException e) {
                        return null;
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }
        });
        setContentView(web);
        web.loadDataWithBaseURL(BASE_URL, readAsset("index.html"), "text/html", "UTF-8", null);
    }

    private String readAsset(String name) {
        try (InputStream in = getAssets().open(name)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            return "<p style='font-family:sans-serif;padding:24px'>介面載入失敗：" + e.getMessage() + "</p>";
        }
    }

    private void openExternal(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
            // 手機沒有瀏覽器就不開
        }
    }

    @Override
    public void onBackPressed() {
        // 先讓頁面處理（關掉面板、離開明細、回到關注清單），頁面不處理才離開 App
        web.evaluateJavascript("window.appBack ? String(window.appBack()) : 'false'", value -> {
            if (!"\"true\"".equals(value)) finish();
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.onPause();        // 頁面變成「看不到」，自動刷新會暫停
        web.pauseTimers();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.resumeTimers();
        web.onResume();       // 回到 App 時，如果已經過了刷新時間會馬上刷新
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
