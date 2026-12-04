package fr.celeste.astro;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.provider.MediaStore;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Céleste en application Android : l'application web, rangée dans les assets, est servie
 * sur une origine https (appassets.androidplatform.net, nom réservé qui ne sort jamais de
 * l'appareil). C'est indispensable : hors contexte sécurisé, Android refuse la caméra,
 * les capteurs d'orientation et la géolocalisation.
 *
 * Apport de l'APK par rapport au site : les photos sont écrites directement dans la galerie
 * (Pictures/Celeste), sans aucune manipulation, via le pont window.CelesteNative.
 */
public class MainActivity extends Activity {

    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/assets/web/index.html";
    private static final int REQ_CAMERA = 101, REQ_GEO = 102, REQ_STORAGE = 103;

    private WebView web;
    private PermissionRequest pendingCam;
    private String pendingGeoOrigin;
    private GeolocationPermissions.Callback pendingGeoCb;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);

        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);   // la vidéo de la caméra démarre seule
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        // La passerelle télescope est en http://192.168.x.x : autorisé, sinon le mode télescope
        // serait inutilisable depuis une page https. Le contenu, lui, vient uniquement des assets.
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " CelesteAPK/" + BuildConfig.VERSION_NAME);

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        web.setBackgroundColor(0xFF05070D);
        web.addJavascriptInterface(new Bridge(), "CelesteNative");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return serveAsset(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
                return true;   // les liens externes (Heavens-Above…) partent dans le navigateur
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                boolean wantsCam = false;
                for (String r : request.getResources())
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) wantsCam = true;
                if (!wantsCam) { request.deny(); return; }
                if (has(Manifest.permission.CAMERA)) {
                    request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
                } else {
                    pendingCam = request;
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA);
                }
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) { pendingCam = null; }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (has(Manifest.permission.ACCESS_FINE_LOCATION)) { cb.invoke(origin, true, true); return; }
                pendingGeoOrigin = origin; pendingGeoCb = cb;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_GEO);
            }
        });

        if (state != null) web.restoreState(state);
        else web.loadUrl(START);
    }

    /**
     * Sert un fichier des assets pour https://appassets.androidplatform.net/assets/…
     * Renvoyer null laisse la requête partir sur le réseau (passerelle télescope, météo, TLE).
     */
    private WebResourceResponse serveAsset(Uri u) {
        if (u == null || !HOST.equals(u.getHost())) return null;
        String path = u.getPath();
        if (path == null || !path.startsWith("/assets/")) return null;
        String name = path.substring("/assets/".length());
        if (name.isEmpty() || name.endsWith("/")) name = name + "index.html";
        if (name.contains("..")) return notFound();
        try {
            InputStream in = getAssets().open(name);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-cache");
            // Charset explicite : sans lui, WebView peut mal lire les accents des fichiers .js
            return new WebResourceResponse(mimeOf(name), textual(name) ? "utf-8" : null,
                    200, "OK", h, in);
        } catch (IOException e) {
            return notFound();
        }
    }

    private WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
    }

    private static boolean textual(String n) {
        return n.endsWith(".html") || n.endsWith(".js") || n.endsWith(".css")
                || n.endsWith(".json") || n.endsWith(".svg") || n.endsWith(".webmanifest")
                || n.endsWith(".txt");
    }

    private static String mimeOf(String n) {
        if (n.endsWith(".html")) return "text/html";
        if (n.endsWith(".js")) return "application/javascript";
        if (n.endsWith(".css")) return "text/css";
        if (n.endsWith(".json")) return "application/json";
        if (n.endsWith(".svg")) return "image/svg+xml";
        if (n.endsWith(".webmanifest")) return "application/manifest+json";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".txt")) return "text/plain";
        // .gz : octets bruts, surtout pas Content-Encoding (la page décompresse elle-même)
        return "application/octet-stream";
    }

    private boolean has(String p) {
        return Build.VERSION.SDK_INT < 23 || checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        if (code == REQ_CAMERA && pendingCam != null) {
            if (ok) pendingCam.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
            else pendingCam.deny();
            pendingCam = null;
        } else if (code == REQ_GEO && pendingGeoCb != null) {
            pendingGeoCb.invoke(pendingGeoOrigin, ok, ok);
            pendingGeoCb = null; pendingGeoOrigin = null;
        }
    }

    @Override
    public void onBackPressed() {
        // L'application empile un état d'historique par panneau ouvert : « retour » les referme
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); if (web != null) web.saveState(b); }
    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override protected void onDestroy() { if (web != null) { web.destroy(); web = null; } super.onDestroy(); }

    /** Pont appelé par photo.js : window.CelesteNative */
    private class Bridge {

        /**
         * Écrit une photo JPEG dans la galerie (Pictures/Celeste). Appelé depuis le fil du pont,
         * pas depuis le fil principal : les écritures MediaStore y sont autorisées.
         *
         * @param b64  image JPEG en base64 (sans en-tête data:)
         * @param name nom de fichier souhaité
         * @return true si la photo est bien dans la galerie
         */
        @JavascriptInterface
        public boolean savePhoto(String b64, String name) {
            OutputStream os = null;
            Uri uri = null;
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                if (data == null || data.length == 0) return false;
                if (name == null || name.isEmpty()) name = "celeste_" + System.currentTimeMillis() + ".jpg";
                String low = name.toLowerCase();
                if (!low.endsWith(".jpg") && !low.endsWith(".png")) { name = name + ".jpg"; low = name.toLowerCase(); }

                ContentValues v = new ContentValues();
                v.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                v.put(MediaStore.Images.Media.MIME_TYPE, low.endsWith(".png") ? "image/png" : "image/jpeg");
                v.put(MediaStore.Images.Media.DATE_ADDED, System.currentTimeMillis() / 1000);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    v.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Celeste");
                    v.put(MediaStore.Images.Media.IS_PENDING, 1);
                } else if (!has(Manifest.permission.WRITE_EXTERNAL_STORAGE)) {
                    runOnUiThread(() -> requestPermissions(
                            new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_STORAGE));
                    return false;   // la page repassera par le partage ; la prochaine photo passera
                }

                uri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
                if (uri == null) return false;
                os = getContentResolver().openOutputStream(uri);
                if (os == null) return false;
                os.write(data);
                os.flush();
                os.close();
                os = null;

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues done = new ContentValues();
                    done.put(MediaStore.Images.Media.IS_PENDING, 0);
                    getContentResolver().update(uri, done, null, null);
                }
                return true;
            } catch (Exception e) {
                try { if (os != null) os.close(); } catch (Exception ignored) {}
                if (uri != null) try { getContentResolver().delete(uri, null, null); } catch (Exception ignored) {}
                return false;
            }
        }

        /** Garde l'écran allumé pendant une série de poses. */
        @JavascriptInterface
        public void keepAwake(final boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        /** Permet à la page de savoir qu'elle tourne dans l'APK. */
        @JavascriptInterface
        public String platform() { return "android"; }
    }
}
