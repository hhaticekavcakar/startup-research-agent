package com.rivalfolio.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.view.View;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Shows the Rivalfolio website inside the app (WebView), so it never opens in the
 * phone's browser. Pages on www.rivalfolio.com stay in the app; every other link
 * (for example a research source) opens in the user's browser.
 *
 * The site calls window.RivalfolioAndroid.printHtml(html, title) for "Download PDF",
 * because window.print() does nothing in a WebView (see lib/research/print-report.ts).
 */
public class LauncherActivity extends Activity {

    private static final String HOST = "www.rivalfolio.com";
    private static final String START_URL = "https://" + HOST + "/calisma-alani";

    private WebView webView;
    /** Kept as a field so it is not garbage-collected while printing. */
    private WebView printView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        int bar = Color.parseColor("#1A1533");
        window.setStatusBarColor(bar);
        window.setNavigationBarColor(bar);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#EBE6FF"));
        setContentView(webView);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true); // localStorage: language, theme, browser-only history
        s.setSupportMultipleWindows(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        CookieManager.getInstance().setAcceptCookie(true); // Supabase session cookie

        webView.addJavascriptInterface(new AndroidBridge(), "RivalfolioAndroid");
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (isOwnSite(uri)) {
                    return false; // stay in the app
                }
                openExternally(uri);
                return true;
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(urlFrom(getIntent()));
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        Uri data = intent.getData();
        if (data != null && isOwnSite(data)) {
            webView.loadUrl(data.toString());
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush(); // keep the login after the app is closed
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    private static String urlFrom(Intent intent) {
        Uri data = intent != null ? intent.getData() : null;
        return data != null && isOwnSite(data) ? data.toString() : START_URL;
    }

    private static boolean isOwnSite(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equalsIgnoreCase(uri.getHost());
    }

    private void openExternally(Uri uri) {
        String scheme = uri.getScheme();
        if (!"https".equals(scheme) && !"http".equals(scheme) && !"mailto".equals(scheme)) {
            return; // ignore intent:, file:, javascript: and other schemes
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (ActivityNotFoundException ignored) {
            // No app can open it; nothing to do.
        }
    }

    /** Methods the website can call. Only www.rivalfolio.com pages load in this WebView. */
    private final class AndroidBridge {
        @JavascriptInterface
        public void printHtml(final String html, final String title) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    printReport(html, title);
                }
            });
        }
    }

    /** Renders the report HTML off-screen and opens Android's print screen ("Save as PDF"). */
    private void printReport(String html, final String title) {
        printView = new WebView(this);
        printView.getSettings().setJavaScriptEnabled(false);
        printView.setVisibility(View.GONE);
        printView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true; // the report is static; never navigate
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (pm == null) {
                    return;
                }
                String job = (title == null || title.isEmpty()) ? "Rivalfolio" : title;
                PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(job);
                pm.print(job, adapter, new PrintAttributes.Builder()
                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                        .build());
            }
        });
        printView.loadDataWithBaseURL("https://" + HOST + "/", html, "text/html", "utf-8", null);
    }
}
