package com.otixgames.driftup;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CredentialOption;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONObject;

/** The game in its own window. Pictures, models and sounds come from inside the app; the code comes from the
 *  site when there is a connection, so updates arrive by themselves, and from inside the app when there isn't. */
public class MainActivity extends Activity {
    private static final String HOST = "driftup.vercel.app", HOME = "https://" + HOST + "/";
    private WebView web;
    private FrameLayout root;
    private volatile boolean offline;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) { WindowManager.LayoutParams p = getWindow().getAttributes(); p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES; getWindow().setAttributes(p); }
        root = new FrameLayout(this); root.setBackgroundColor(Color.BLACK); setContentView(root);
        root.setOnApplyWindowInsetsListener((v, in) -> { // keep the picture clear of the camera hole
            if (Build.VERSION.SDK_INT >= 30) { Insets c = in.getInsets(WindowInsets.Type.displayCutout()); v.setPadding(c.left, 0, c.right, 0); }
            else if (Build.VERSION.SDK_INT >= 28 && in.getDisplayCutout() != null) v.setPadding(in.getDisplayCutout().getSafeInsetLeft(), 0, in.getDisplayCutout().getSafeInsetRight(), 0);
            return in; });
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        open();
    }

    private void open() {
        offline = !connected(); web = new WebView(this); web.setBackgroundColor(Color.rgb(10, 14, 26));
        root.addView(web, new FrameLayout.LayoutParams(-1, -1)); WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); s.setTextZoom(100); s.setSupportZoom(false);
        s.setUserAgentString(s.getUserAgentString() + " DriftUpApp/" + BuildConfig.VERSION_NAME);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setVerticalScrollBarEnabled(false); web.setHorizontalScrollBarEnabled(false); web.setHapticFeedbackEnabled(false); web.setOnLongClickListener(v -> true);
        web.addJavascriptInterface(new Bridge(), "DriftApp"); web.setWebChromeClient(new WebChromeClient()); web.setWebViewClient(new Client()); web.loadUrl(HOME);
    }

    private class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { // only our own pages open in here
            Uri u = r.getUrl(); if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return false;
            if (r.isForMainFrame() && "https".equals(u.getScheme())) try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (RuntimeException ignored) { }
            return true;
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl(); String p = u.getPath(); if (!"GET".equals(r.getMethod()) || !HOST.equals(u.getHost()) || p == null || p.startsWith("/api/") || p.contains("..")) return null;
            p = p.equals("/") ? "index.html" : p.substring(1); return p.startsWith("assets/") || p.startsWith("vendor/") || offline ? packed(p) : null;
        }
        @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { // the page itself or its code didn't arrive: use the copy in the app
            String p = r.getUrl().getPath(); if (offline || !HOST.equals(r.getUrl().getHost()) || p == null || !(r.isForMainFrame() || p.endsWith(".js") || p.endsWith(".css"))) return;
            offline = true; v.post(() -> v.loadUrl(HOME));
        }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { if (v == web) { root.removeView(v); v.destroy(); open(); } return true; }
    }

    private WebResourceResponse packed(String p) {
        try {
            InputStream in = getAssets().open(p); String x = p.substring(p.lastIndexOf('.') + 1), t;
            switch (x) { case "html": t = "text/html"; break; case "js": t = "text/javascript"; break; case "css": t = "text/css"; break; case "json": t = "application/json"; break; case "webmanifest": t = "application/manifest+json"; break; case "webp": t = "image/webp"; break; case "jpg": t = "image/jpeg"; break; case "png": t = "image/png"; break; default: t = "application/octet-stream"; }
            Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-store"); h.put("X-Drift-Up", "packed"); boolean text = t.startsWith("text") || t.contains("json");
            return new WebResourceResponse(t, text ? "utf-8" : null, 200, "OK", h, in);
        } catch (IOException missing) { return null; } // newer than this app: fetch it from the site
    }

    private boolean connected() {
        ConnectivityManager m = getSystemService(ConnectivityManager.class); NetworkCapabilities c = m == null ? null : m.getNetworkCapabilities(m.getActiveNetwork());
        return c != null && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    /** What the game may ask the phone to do. */
    private class Bridge {
        @JavascriptInterface public void signIn(String client, String nonce) { runOnUiThread(() -> ask(client, nonce, false, "")); }
    }

    /** Google's sign-in window first; if this phone can't show it, its plain account list. Failures are told in Google's own words. */
    private void ask(String client, String nonce, boolean list, String before) {
        CredentialOption o = list ? new GetGoogleIdOption.Builder().setServerClientId(client).setNonce(nonce).setFilterByAuthorizedAccounts(false).setAutoSelectEnabled(false).build() : new GetSignInWithGoogleOption.Builder(client).setNonce(nonce).build();
        try {
            CredentialManager.create(this).getCredentialAsync(this, new GetCredentialRequest.Builder().addCredentialOption(o).build(), new CancellationSignal(), getMainExecutor2(), new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override public void onResult(GetCredentialResponse r) {
                    Credential c = r.getCredential(); String token = null, why = "answer " + c.getType();
                    if (c instanceof CustomCredential && (GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType()) || GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_SIWG_CREDENTIAL.equals(c.getType()))) try { token = GoogleIdTokenCredential.createFrom(c.getData()).getIdToken(); } catch (RuntimeException e) { why = "unreadable answer"; }
                    answer(token, token == null ? why : "");
                }
                @Override public void onError(GetCredentialException e) {
                    String m = String.valueOf(e.getMessage()), why = before + (list ? " / " : "") + e.getClass().getSimpleName().replace("GetCredential", "").replace("Exception", "") + ": " + m;
                    if (e instanceof GetCredentialCancellationException && !m.contains("[")) answer(null, list ? why : "cancelled"); // closed by the player
                    else if (!list) ask(client, nonce, true, why); else answer(null, why);
                }
            });
        } catch (RuntimeException e) { if (!list) ask(client, nonce, true, e.getClass().getSimpleName()); else answer(null, before + " / " + e.getClass().getSimpleName()); }
    }
    private java.util.concurrent.Executor getMainExecutor2() { return r -> runOnUiThread(r); }
    private void answer(String token, String why) { if (web != null) web.evaluateJavascript("self.driftSignedIn&&driftSignedIn(" + (token == null ? "null" : JSONObject.quote(token)) + "," + JSONObject.quote(why) + ")", null); }

    private void back() { web.evaluateJavascript("self.driftBack?driftBack():false", done -> { if (!"true".equals(done)) { if (web.canGoBack()) web.goBack(); else moveTaskToBack(true); } }); }
    @SuppressWarnings("deprecation") @Override public void onBackPressed() { back(); }

    @Override public void onWindowFocusChanged(boolean on) { super.onWindowFocusChanged(on); if (on) full(); }
    @SuppressWarnings("deprecation") private void full() {
        if (Build.VERSION.SDK_INT >= 30) { getWindow().setDecorFitsSystemWindows(false); WindowInsetsController c = getWindow().getInsetsController(); if (c != null) { c.hide(WindowInsets.Type.systemBars()); c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); } }
        else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    @Override protected void onPause() { super.onPause(); web.onPause(); CookieManager.getInstance().flush(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { root.removeAllViews(); web.destroy(); super.onDestroy(); }
}
