package cn.readseed.tablet;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicInteger;

public class MainActivity extends BridgeActivity {

    private final Object ttsLock = new Object();
    private TextToSpeech nativeTts;
    private volatile boolean ttsReady = false;
    private volatile boolean usAvailable = false;
    private volatile boolean ukAvailable = false;
    private boolean ttsBridgeRegistered = false;
    private final AtomicInteger utteranceSeq = new AtomicInteger(0);

    private class NativeTtsBridge {
        @JavascriptInterface
        public boolean isAvailable() {
            synchronized (ttsLock) {
                return ttsReady && (usAvailable || ukAvailable) && nativeTts != null;
            }
        }

        @JavascriptInterface
        public boolean speak(String text, String langTag, float rate) {
            if (text == null || text.trim().isEmpty()) {
                return false;
            }
            synchronized (ttsLock) {
                if (!ttsReady || (!usAvailable && !ukAvailable) || nativeTts == null) {
                    return false;
                }
                try {
                    Locale target = (langTag != null && langTag.toLowerCase(Locale.ROOT).startsWith("en-gb") && ukAvailable)
                        ? Locale.UK
                        : (usAvailable ? Locale.US : Locale.UK);
                    nativeTts.setLanguage(target);
                    float safeRate = Math.max(0.65f, Math.min(1.25f, rate));
                    nativeTts.setSpeechRate(safeRate);
                    String uid = "readseed_" + utteranceSeq.incrementAndGet();
                    int res = nativeTts.speak(text.trim(), TextToSpeech.QUEUE_FLUSH, null, uid);
                    return res == TextToSpeech.SUCCESS;
                } catch (Exception ignored) {
                    return false;
                }
            }
        }

        @JavascriptInterface
        public void stop() {
            synchronized (ttsLock) {
                if (nativeTts != null) {
                    try {
                        nativeTts.stop();
                    } catch (Exception ignored) {
                        // ignore
                    }
                }
            }
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Must register custom Capacitor plugins BEFORE super.onCreate() loads the bridge
        registerPlugin(ReadSeedEdgeTtsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        nativeTts = new TextToSpeech(this, status -> {
            synchronized (ttsLock) {
                if (status == TextToSpeech.SUCCESS && nativeTts != null) {
                    int usRes = nativeTts.isLanguageAvailable(Locale.US);
                    int ukRes = nativeTts.isLanguageAvailable(Locale.UK);
                    usAvailable = usRes >= TextToSpeech.LANG_AVAILABLE;
                    ukAvailable = ukRes >= TextToSpeech.LANG_AVAILABLE;
                    if (usAvailable) {
                        nativeTts.setLanguage(Locale.US);
                    } else if (ukAvailable) {
                        nativeTts.setLanguage(Locale.UK);
                    }
                    ttsReady = true;
                }
            }
        });

        registerNativeTtsBridge();
    }

    private void registerNativeTtsBridge() {
        if (!ttsBridgeRegistered && this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().addJavascriptInterface(new NativeTtsBridge(), "ReadSeedNativeTts");
            ttsBridgeRegistered = true;
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebSettings settings = this.bridge.getWebView().getSettings();
            // Allow smooth continuous sentence-to-sentence MP3 playback in the lyrics reader
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setDomStorageEnabled(true);
            registerNativeTtsBridge();
        }
    }

    @Override
    public void onDestroy() {
        synchronized (ttsLock) {
            if (nativeTts != null) {
                try {
                    nativeTts.stop();
                    nativeTts.shutdown();
                } catch (Exception ignored) {
                    // ignore
                }
                nativeTts = null;
            }
            ttsReady = false;
        }
        super.onDestroy();
    }
}
