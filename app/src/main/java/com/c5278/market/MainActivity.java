package com.c5278.market;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * 交易所看盤：整個介面是 assets/index.html。
 * 頁面用「玩樂宇宙大解密」的網址當基底載入，所以頁面裡的程式可以像網站自己一樣
 * 直接讀 /data/... 的資料和物品圖示，也能用網站自己的即時來源。
 */
public class MainActivity extends Activity {
    private static final String BASE_URL = "https://rebirth-market.vercel.app/app/";
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window window = getWindow();
        window.setStatusBarColor(Color.WHITE);
        window.setNavigationBarColor(Color.WHITE);
        window.getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#EEF1F5"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);   // 關注清單、設定存在 localStorage
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                openExternal(request.getUrl());   // 頁面裡的連結一律用手機瀏覽器開
                return true;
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
