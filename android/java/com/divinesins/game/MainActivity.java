package com.divinesins.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * DIVINE SINS - native shell. Hosts the single-file web game in a WebView and
 * serves it from app assets under a virtual https origin so that localStorage /
 * IndexedDB persist and the page is a secure context (no file:// quirks).
 * No network permission is requested; the game is fully offline.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/assets/index.html";

    private FrameLayout root;
    private WebView web;
    private AlertDialog exitDialog;

    // ------------------------------------------------------------------ lifecycle
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = w.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp);
        }
        w.setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.BLACK));
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        setContentView(root);
        createWebView();
        applyImmersive();
    }

    private void createWebView() {
        if (web != null) {
            root.removeView(web);
            try { web.destroy(); } catch (Throwable t) { /* ignore */ }
        }
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setLayoutParams(new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setLongClickable(false);
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) { return true; } // swallow: no text selection / context menu
        });
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setLoadWithOverviewMode(false);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        WebView.setWebContentsDebuggingEnabled(false);

        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebViewClient(new AssetClient());
        web.loadUrl(START_URL);
        root.addView(web);
        web.requestFocus();
    }

    @Override
    protected void onResume() {
        super.onResume();
        applyImmersive();
        if (web != null) web.onResume();
    }

    @Override
    protected void onPause() {
        // Let the game autosave and show its pause menu before WebView timers freeze.
        runJs("try{window.dispatchEvent(new Event('blur'));var g=window.__g;if(g&&g.saveGame)g.saveGame(true);}catch(e){}");
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onStop() {
        runJs("try{var g=window.__g;if(g&&g.saveGame)g.saveGame(true);}catch(e){}");
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        if (exitDialog != null && exitDialog.isShowing()) exitDialog.dismiss();
        if (web != null) {
            root.removeView(web);
            try { web.destroy(); } catch (Throwable t) { /* ignore */ }
            web = null;
        }
        super.onDestroy();
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersive();
    }

    // ------------------------------------------------------------------ immersive
    @SuppressWarnings("deprecation")
    private void applyImmersive() {
        View d = getWindow().getDecorView();
        d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        if (Build.VERSION.SDK_INT >= 30) {
            android.view.WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(android.view.WindowInsets.Type.statusBars() | android.view.WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        }
    }

    // ------------------------------------------------------------------ back button
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        if (exitDialog != null && exitDialog.isShowing()) { exitDialog.dismiss(); return; }
        // In play: forward Escape (menu / close top window). Anywhere else (title, loading): confirm exit.
        String js = "(function(){try{var g=window.__g;if(g&&g.state==='play'){"
                + "var o={code:'Escape',key:'Escape',keyCode:27,which:27,bubbles:true,cancelable:true};"
                + "window.dispatchEvent(new KeyboardEvent('keydown',o));window.dispatchEvent(new KeyboardEvent('keyup',o));"
                + "return 'sent';}}catch(e){}return 'exit';})()";
        web.evaluateJavascript(js, new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) {
                if (v == null || !v.contains("sent")) confirmExit();
            }
        });
    }

    private void confirmExit() {
        if (isFinishing()) return;
        exitDialog = new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle(R.string.exit_title)
                .setMessage(R.string.exit_msg)
                .setNegativeButton(R.string.exit_no, null)
                .setPositiveButton(R.string.exit_yes, new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface d, int which) { finish(); }
                })
                .create();
        exitDialog.setOnDismissListener(new DialogInterface.OnDismissListener() {
            @Override public void onDismiss(DialogInterface d) { applyImmersive(); }
        });
        exitDialog.show();
    }

    private void runJs(String js) {
        if (web == null) return;
        try { web.evaluateJavascript(js, null); } catch (Throwable t) { /* ignore */ }
    }

    // ------------------------------------------------------------------ JS bridge
    private class Bridge {
        @JavascriptInterface public void exit() {
            runOnUiThread(new Runnable() { @Override public void run() { finish(); } });
        }
    }

    // ------------------------------------------------------------------ asset server
    private class AssetClient extends WebViewClient {
        private final Map<String, String> mime = new HashMap<String, String>();
        AssetClient() {
            mime.put("html", "text/html"); mime.put("htm", "text/html");
            mime.put("js", "text/javascript"); mime.put("mjs", "text/javascript");
            mime.put("css", "text/css"); mime.put("json", "application/json");
            mime.put("png", "image/png"); mime.put("jpg", "image/jpeg"); mime.put("jpeg", "image/jpeg");
            mime.put("webp", "image/webp"); mime.put("gif", "image/gif"); mime.put("svg", "image/svg+xml");
            mime.put("mp3", "audio/mpeg"); mime.put("ogg", "audio/ogg"); mime.put("wav", "audio/wav");
            mime.put("woff", "font/woff"); mime.put("woff2", "font/woff2"); mime.put("ttf", "font/ttf");
            mime.put("wasm", "application/wasm"); mime.put("txt", "text/plain");
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            android.net.Uri u = req.getUrl();
            if (!"https".equals(u.getScheme()) || !HOST.equals(u.getHost())) {
                return deny(); // offline game: never touch the network
            }
            String path = u.getPath();
            if (path == null || path.equals("/") || path.isEmpty()) path = "/assets/index.html";
            if (!path.startsWith("/assets/")) return notFound();
            String name = path.substring("/assets/".length());
            if (name.contains("..")) return notFound();
            AssetManager am = getAssets();
            try {
                InputStream in = am.open(name, AssetManager.ACCESS_STREAMING);
                String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase();
                String type = mime.get(ext);
                if (type == null) type = "application/octet-stream";
                Map<String, String> h = new HashMap<String, String>();
                h.put("Cache-Control", "no-cache");
                h.put("Access-Control-Allow-Origin", "https://" + HOST);
                WebResourceResponse r = new WebResourceResponse(type, "utf-8", in);
                r.setStatusCodeAndReasonPhrase(200, "OK");
                r.setResponseHeaders(h);
                return r;
            } catch (IOException e) {
                return notFound();
            }
        }

        private WebResourceResponse notFound() { return stub(404, "Not Found"); }
        private WebResourceResponse deny() { return stub(403, "Blocked"); }
        private WebResourceResponse stub(int code, String reason) {
            WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", new java.io.ByteArrayInputStream(new byte[0]));
            r.setStatusCodeAndReasonPhrase(code, reason);
            return r;
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !HOST.equals(request.getUrl().getHost()); // never navigate away from the game
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // Renderer died (OOM / crash): rebuild the WebView instead of killing the app.
            Toast.makeText(MainActivity.this, R.string.crash_msg, Toast.LENGTH_LONG).show();
            root.post(new Runnable() { @Override public void run() { createWebView(); } });
            return true;
        }
    }
}
