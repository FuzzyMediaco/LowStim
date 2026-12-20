package com.doodleforge.slate;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.io.File;
import java.io.DataInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final String ASSET_ORIGIN = "https://slate.appassets.androidplatform.net";
    private static final int MICROPHONE = 13, MODEL_PICKER = 14, PROJECT_IMPORT = 15, PROJECT_EXPORT = 16;
    private static final int MAX_PROJECT_BYTES = 96000;
    private static final long MAX_MODEL_BYTES = 3_000_000_000L;
    private static final ExecutorService MODEL_WORKER = Executors.newSingleThreadExecutor();
    // Only MODEL_WORKER may touch the optional planner. Neither native
    // initialization nor model discovery should block starting the canvas.
    private static boolean loaded;
    private static volatile boolean unavailable;
    private static boolean loadPlanner() {
        if (loaded) return true;
        if (unavailable) return false;
        try {
            System.loadLibrary("forge");
            loaded = true;
        } catch (LinkageError | SecurityException failure) {
            unavailable = true;
        }
        return loaded;
    }
    private static native String generate(String path, String prompt, String grammar, String adapter);
    private static native void resetModel();

    private WebView web;
    private File model;
    private String adapterPath;
    private OfflineSpeech speech;
    private TextToSpeech tts;
    private boolean ttsReady;
    private boolean choosing, destroyed, voiceRequested;
    private String projectExport;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            openSlate();
        } catch (RuntimeException | LinkageError failure) {
            // An unavailable or updating WebView must not cause a crash loop.
            android.widget.TextView message = new android.widget.TextView(this);
            message.setPadding(48,96,48,48);
            message.setText("Could not open the slate. Check Android System WebView and restart LowStim. "
                + failure.getClass().getSimpleName());
            setContentView(message);
        }
    }

    private void openSlate() {
        model = new File(getFilesDir(), "planner.gguf");
        speech = new OfflineSpeech(this);
        web = new WebView(this);
        web.setBackgroundColor(Color.WHITE);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.addJavascriptInterface(new DeviceBridge(), "SlateDevice");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                final Uri uri = request.getUrl();
                final String path = uri.getPath();
                if (!"https".equals(uri.getScheme()) || !"slate.appassets.androidplatform.net".equals(uri.getHost())
                        || path == null || !path.matches("/(?:fonts/)?[A-Za-z0-9_-]+\\.(html|js|json|webmanifest|png|css|woff2?|ttf)"))
                    return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
                try {
                    final String mime = path.endsWith(".html") ? "text/html" :
                            path.endsWith(".js") ? "text/javascript" :
                            path.endsWith(".css") ? "text/css" : path.endsWith(".woff2") ? "font/woff2" :
                            path.endsWith(".woff") ? "font/woff" : path.endsWith(".ttf") ? "font/ttf" :
                            path.endsWith(".png") ? "image/png" : "application/json";
                    return new WebResourceResponse(mime, mime.startsWith("text/") || mime.equals("application/json") ? "UTF-8" : null,
                            getAssets().open(path.substring(1)));
                } catch (IOException absent) {
                    return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
                }
            }
        });
        setContentView(web);
        web.loadUrl(ASSET_ORIGIN + "/index.html");
        web.post(() -> {
            if (destroyed || !web.isAttachedToWindow()) return;
            WindowInsetsController controller = web.getWindowInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
            }
        });
    }

    private void speakOffline(String line) {
        if (destroyed || line == null || line.length() > 240) return;
        if (ttsReady) { tts.speak(line, TextToSpeech.QUEUE_FLUSH, null, "forge-avatar"); return; }
        if (tts != null) return;
        try {
            tts = new TextToSpeech(this, result -> runOnUiThread(() -> {
                if (destroyed || result != TextToSpeech.SUCCESS || tts == null) return;
                java.util.Set<android.speech.tts.Voice> voices = tts.getVoices();
                if (voices == null) return;
                for (android.speech.tts.Voice voice : voices) {
                    if (voice == null || voice.isNetworkConnectionRequired() || voice.getLocale() == null
                            || !"en".equals(voice.getLocale().getLanguage())
                            || (voice.getFeatures() != null && voice.getFeatures().contains("notInstalled"))) continue;
                    if (tts.setVoice(voice) == TextToSpeech.SUCCESS) {
                        ttsReady = true;
                        tts.speak(line, TextToSpeech.QUEUE_FLUSH, null, "forge-avatar");
                        break;
                    }
                }
            }));
        } catch (RuntimeException unavailable) { ttsReady = false; }
    }

    private void script(String code) {
        runOnUiThread(() -> { if (!destroyed && web != null) web.evaluateJavascript(code, null); });
    }

    private void voiceResult(String text, String error) {
        script("window.slateVoiceResult?.(" + JSONObject.quote(text) + "," + JSONObject.quote(error) + ")");
    }

    private void modelResult(String text) {
        script("window.slateModelResult?.(" + JSONObject.quote(text) + "," + model.isFile() + ")");
    }

    // Called only on MODEL_WORKER. Copy anew per activity so an app update also updates the adapter.
    private String sceneAdapter() {
        if (adapterPath != null) return adapterPath;
        File destination = new File(getFilesDir(), "lowstim-lora.gguf");
        try (InputStream input = getAssets().open("lowstim-lora.gguf")) {
            java.nio.file.Files.copy(input, destination.toPath(), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
            adapterPath = destination.getAbsolutePath();
        } catch (IOException unavailable) { adapterPath = ""; }
        return adapterPath;
    }

    public final class DeviceBridge {
        @JavascriptInterface public boolean hasModel() { return !unavailable && model.isFile(); }
        @JavascriptInterface public void plan(int id, String prompt, String grammar) {
            if (!hasModel() || prompt.length() > 6400 || grammar.length() > 6000) {
                script("window.slatePlanResult?.(" + id + ",'')");
                return;
            }
            MODEL_WORKER.execute(() -> {
                String output = "";
                try {
                    if (loadPlanner()) output = generate(model.getAbsolutePath(), prompt, grammar, sceneAdapter());
                } catch (LinkageError | RuntimeException failure) { unavailable = true; }
                script("window.slatePlanResult?.(" + id + "," + JSONObject.quote(output) + ")");
            });
        }
        @JavascriptInterface public void importModel() {
            runOnUiThread(() -> {
                if (choosing || destroyed) return;
                if (unavailable) { modelResult("This phone could not load the ARM64 model engine."); return; }
                choosing = true;
                Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(picker, MODEL_PICKER); }
                catch (RuntimeException failure) { choosing = false; modelResult("File picker is unavailable."); }
            });
        }
        @JavascriptInterface public void listen() { runOnUiThread(() -> { voiceRequested = true; beginVoice(); }); }
        @JavascriptInterface public void cancelVoice() {
            runOnUiThread(() -> { voiceRequested = false; speech.cancel(); });
        }
        @JavascriptInterface public void importCreation() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                try { startActivityForResult(intent, PROJECT_IMPORT); }
                catch (Exception unavailable) { projectResult(null, "File picker is unavailable."); }
            });
        }
        @JavascriptInterface public void exportCreation(String filename, String json) {
            if (json == null || json.getBytes(StandardCharsets.UTF_8).length > MAX_PROJECT_BYTES ||
                    filename == null || !filename.matches("[A-Za-z0-9 _-]{1,80}\\.lowstim")) {
                projectResult(null, "This creation could not be exported.");
                return;
            }
            runOnUiThread(() -> {
                if (projectExport != null) return;
                projectExport = json;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, filename);
                try { startActivityForResult(intent, PROJECT_EXPORT); }
                catch (Exception unavailable) { projectExport = null; projectResult(null,"File picker is unavailable."); }
            });
        }
        @JavascriptInterface public void stopVoice() {
            runOnUiThread(() -> speech.stop());
        }
        @JavascriptInterface public void say(String line) {
            runOnUiThread(() -> speakOffline(line));
        }
    }

    private void beginVoice() {
        if (destroyed || !voiceRequested) return;
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MICROPHONE);
            return;
        }
        voiceRequested = false;
        if (!speech.start(this::voiceResult)) voiceResult("", "The previous recording is still finishing.");
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        if (code != MICROPHONE || !voiceRequested) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) beginVoice();
        else { voiceRequested = false; voiceResult("", "Microphone permission is needed to speak. You can still draw or type."); }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == PROJECT_IMPORT || request == PROJECT_EXPORT) {
            String export = projectExport;
            if (request == PROJECT_EXPORT) projectExport = null;
            if (result == RESULT_OK && data != null && data.getData() != null) {
                Uri file = data.getData();
                MODEL_WORKER.execute(() -> projectFile(request, file, export));
            }
            return;
        }
        if (request != MODEL_PICKER) return;
        choosing = false;
        if (result != RESULT_OK || data == null || data.getData() == null) {
            modelResult("Model import canceled.");
            return;
        }
        final Uri source = data.getData();
        script("document.querySelector('#model').disabled=true;document.querySelector('#modelInfo').textContent='Copying the model to this phone…';");
        MODEL_WORKER.execute(() -> copyModel(source));
    }

    private void projectResult(String text, String message) {
        script("window.slateProjectResult?.(" + (text == null ? "null" : JSONObject.quote(text)) +
                "," + JSONObject.quote(message) + ")");
    }

    private void projectFile(int request, Uri file, String export) {
        try {
            if (request == PROJECT_IMPORT) {
                try (InputStream stream = getContentResolver().openInputStream(file)) {
                    if (stream == null) throw new IOException("Missing file");
                    ByteArrayOutputStream contents = new ByteArrayOutputStream();
                    byte[] bytes = new byte[4096];
                    for (int n; (n = stream.read(bytes)) != -1;) {
                        if (contents.size() + n > MAX_PROJECT_BYTES) throw new IOException("Project too large");
                        contents.write(bytes, 0, n);
                    }
                    projectResult(new String(contents.toByteArray(), StandardCharsets.UTF_8), "");
                }
            } else {
                try (OutputStream stream = getContentResolver().openOutputStream(file, "wt")) {
                    if (stream == null || export == null) throw new IOException("Missing file");
                    stream.write(export.getBytes(StandardCharsets.UTF_8));
                    projectResult(null, "Creation exported.");
                }
            }
        } catch (IOException | SecurityException unavailable) {
            projectResult(null, "The creation file could not be read or written.");
        }
    }

    private void copyModel(Uri source) {
        final File temporary = new File(getFilesDir(), "planner-import.gguf");
        try {
            try (InputStream in = getContentResolver().openInputStream(source);
                 FileOutputStream out = new FileOutputStream(temporary)) {
                if (in == null) throw new IOException("Missing file");
                byte[] header = new byte[4];
                new DataInputStream(in).readFully(header);
                if (header[0] != 'G' || header[1] != 'G' || header[2] != 'U' || header[3] != 'F')
                    throw new IOException("Expected a GGUF model");
                out.write(header);
                byte[] buffer = new byte[1024 * 1024];
                long total = 4;
                for (int count; (count = in.read(buffer)) != -1;) {
                    total += count;
                    if (total > MAX_MODEL_BYTES) throw new IOException("Model exceeds the 3 GB import limit");
                    out.write(buffer, 0, count);
                }
                if (total < 1_000_000) throw new IOException("Model file is incomplete");
                out.getFD().sync();
            }
            java.nio.file.Files.move(temporary.toPath(), model.toPath(),
                java.nio.file.StandardCopyOption.REPLACE_EXISTING, java.nio.file.StandardCopyOption.ATOMIC_MOVE);
            if (loaded) resetModel();
            modelResult("Model imported. Qwen loads the first time you make a scene.");
        } catch (IOException | SecurityException error) {
            temporary.delete();
            modelResult("Import failed. Choose a complete GGUF below 3 GB and check free storage.");
        }
    }

    @Override protected void onStop() {
        super.onStop();
        voiceRequested = false;
        if (speech != null) speech.cancel();
        script("window.slatePauseVoice?.();");
    }

    @Override protected void onDestroy() {
        destroyed = true;
        if (speech != null) speech.close();
        if (tts != null) tts.shutdown();
        if (web != null) {
            web.removeJavascriptInterface("SlateDevice");
            web.destroy();
        }
        super.onDestroy();
    }
}
