package app.stillroom.android;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import org.json.JSONObject;
import java.io.File;
import java.io.FileInputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Collections;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final int BOOKS = 1, SONGS = 2, FOLDER = 3, SAVE = 4,
            PRACTICE_TRACK = 5, PHOTOS = 6, DEFAULT_PHOTO = 7;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private WebView web;
    private DocumentFiles documents;
    private File pendingExport;
    private boolean pickerOpen;
    private TextToSpeech narrator;
    private boolean voiceReady;
    private String pendingSpeech;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        documents = new DocumentFiles(getContentResolver());
        FrameLayout root = new FrameLayout(this);
        int paper = Color.rgb(248,248,241);
        root.setBackgroundColor(paper);
        getWindow().setStatusBarColor(paper);
        getWindow().setNavigationBarColor(paper);
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bars.left,bars.top,bars.right,bars.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            new AlertDialog.Builder(this).setTitle("Update Android System WebView")
                    .setMessage("Install an Android System WebView or Chrome update, then reopen Stillroom.")
                    .setPositiveButton("Close",(d,w)->finish()).show();
            return;
        }
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setBackgroundColor(paper);
        LocalResources resources = new LocalResources(this, documents);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return resources.respond(request);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (LocalResources.local(url)) return !"/assets/index.html".equals(url.getPath());
                if (request.isForMainFrame() && "https".equals(url.getScheme()) && request.hasGesture()) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW,url).addCategory(Intent.CATEGORY_BROWSABLE)); }
                    catch (ActivityNotFoundException e) { message("No browser is available to open this book source."); }
                }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        WebViewCompat.addWebMessageListener(web, "StillroomAndroid",
                Collections.singleton(LocalResources.ORIGIN),
                (view, msg, origin, mainFrame, reply) -> {
                    if (!mainFrame || !LocalResources.local(origin)) return;
                    try { handleCommand(new JSONObject(msg.getData())); }
                    catch (Exception e) { message("Could not complete the request."); }
                });
        if (state != null && state.getString("export") != null)
            pendingExport = new File(getCacheDir(),state.getString("export"));
        web.loadUrl(LocalResources.HOME);
    }

    private void handleCommand(JSONObject command) throws Exception {
        switch (command.getString("action")) {
            case "folder": pick(FOLDER); break;
            case "songs": pick(SONGS); break;
            case "books": pick(BOOKS); break;
            case "practice-track": pick(PRACTICE_TRACK); break;
            case "calendar-photos": pick(PHOTOS); break;
            case "calendar-default": pick(DEFAULT_PHOTO); break;
            case "release": documents.release(command.getString("batch")); break;
            case "save": startExport(command.getString("name"),command.getString("text")); break;
            case "speak": speak(command.getString("text")); break;
            case "silence":
                pendingSpeech = null;
                if (narrator != null) narrator.stop();
                break;
        }
    }

    private void pick(int request) {
        if (pickerOpen) return;
        Intent intent;
        if (request == FOLDER) intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        else {
            intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
            if (request == PHOTOS || request == DEFAULT_PHOTO) intent.setType("image/*");
            else if (request == SONGS || request == PRACTICE_TRACK) intent.setType("audio/*");
            else intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, request != PRACTICE_TRACK && request != DEFAULT_PHOTO);
            if (request == BOOKS) intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                    "application/epub+zip", "text/plain", "application/octet-stream","application/zip"});
        }
        launchPicker(intent,request);
    }

    private void launchPicker(Intent intent, int request) {
        try { pickerOpen = true; startActivityForResult(intent,request); }
        catch (ActivityNotFoundException e) { pickerOpen = false; message("Android’s file picker is unavailable."); }
    }

    private void startExport(String name, String text) {
        if (pickerOpen) return;
        pickerOpen = true;
        io.execute(() -> {
            try {
                File file = File.createTempFile("stillroom-export-", ".txt",getCacheDir());
                Files.write(file.toPath(),text.getBytes(StandardCharsets.UTF_8));
                runOnUiThread(() -> {
                    if (isDestroyed()) { file.delete(); return; }
                    pendingExport = file;
                    Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("text/plain")
                            .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE,name);
                    launchPicker(intent,SAVE);
                    if (!pickerOpen) { pendingExport = null; file.delete(); }
                });
            } catch (Exception e) { runOnUiThread(() -> {pickerOpen = false; message("Could not prepare this export.");}); }
        });
    }

    @Override protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request,result,intent);
        pickerOpen = false;
        if (request == SAVE) {
            File file = pendingExport;
            pendingExport = null;
            if (file == null) return;
            if (result != RESULT_OK || intent == null || !DocumentFiles.isContent(intent.getData())) { file.delete(); return; }
            Uri destination = intent.getData();
            io.execute(() -> {
                try (FileInputStream input = new FileInputStream(file);
                     OutputStream output = getContentResolver().openOutputStream(destination,"wt")) {
                    if (output == null) throw new java.io.IOException();
                    byte[] buf = new byte[16384];
                    for (int n; (n=input.read(buf)) != -1;) output.write(buf,0,n);
                    output.flush();
                    runOnUiThread(() -> message("File saved."));
                } catch (Exception e) { runOnUiThread(() -> message("Could not save this file.")); }
                finally { file.delete(); }
            });
            return;
        }
        if (result != RESULT_OK || intent == null) return;
        final String kind;
        switch (request) {
            case SONGS:
            case FOLDER: kind = "songs"; break;
            case BOOKS: kind = "books"; break;
            case PRACTICE_TRACK: kind = "practice-track"; break;
            case PHOTOS: kind = "calendar-photos"; break;
            case DEFAULT_PHOTO: kind = "calendar-default"; break;
            default: return;
        }
        io.execute(() -> {
            try {
                JSONObject detail = documents.select(intent, request == FOLDER, kind);
                runOnUiThread(() -> {
                    if (isDestroyed()) return;
                    if (detail.optJSONArray("files").length() == 0) message("No matching files found.");
                    web.evaluateJavascript("window.dispatchEvent(new CustomEvent('stillroom-files',{detail:" + detail + "}))",null);
                });
            } catch (Exception e) { runOnUiThread(() -> message("Android could not read the selected files.")); }
        });
    }

    private void speak(String text) {
        pendingSpeech = text;
        if (narrator == null) {
            narrator = new TextToSpeech(getApplicationContext(),status -> runOnUiThread(() -> {
                if (isDestroyed() || narrator == null) return;
                if (status == TextToSpeech.SUCCESS) {
                    Set<Voice> voices = narrator.getVoices();
                    if (voices != null) for (Voice v : voices) {
                        if ("en".equals(v.getLocale().getLanguage()) && !v.isNetworkConnectionRequired()
                                && narrator.setVoice(v) == TextToSpeech.SUCCESS) { voiceReady = true; break; }
                    }
                }
                narrator.setSpeechRate(.84f);
                readPendingSpeech();
            }));
        } else readPendingSpeech();
    }

    private void readPendingSpeech() {
        if (pendingSpeech == null) return;
        if (voiceReady) narrator.speak(pendingSpeech,TextToSpeech.QUEUE_FLUSH,null,"practice");
        else message("An offline English voice can be added in Android text-to-speech settings.");
        pendingSpeech = null;
    }

    @Override protected void onSaveInstanceState(Bundle state) {
        if (pendingExport != null) state.putString("export",pendingExport.getName());
        super.onSaveInstanceState(state);
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("(function(){const d=document.querySelector('dialog[open]');if(!d)return false;d.dispatchEvent(new Event('cancel',{cancelable:true}));return true;})()", closed -> {
            if ("true".equals(closed)) return;
            if (web.canGoBack()) web.goBack(); else finish();
        });
    }
    private void message(String text) { Toast.makeText(this,text,Toast.LENGTH_SHORT).show(); }

    @Override protected void onDestroy() {
        if (narrator != null) { narrator.stop(); narrator.shutdown(); }
        io.shutdown();
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
