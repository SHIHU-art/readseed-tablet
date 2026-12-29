package cn.readseed.tablet;

import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Capacitor plugin exposing native Android Edge Neural TTS synthesis + permanent disk caching
 * to the ReadSeed WebView via `registerPlugin('ReadSeedEdgeTts')`.
 */
@CapacitorPlugin(name = "ReadSeedEdgeTts")
public class ReadSeedEdgeTtsPlugin extends Plugin {

    private final EdgeTtsClient client = new EdgeTtsClient();
    private final ExecutorService executor = Executors.newFixedThreadPool(2);

    @PluginMethod
    public void synthesize(PluginCall call) {
        String text = call.getString("text", "");
        String voice = call.getString("voice", "jenny");
        if (text == null || text.trim().isEmpty() || text.trim().length() > 280) {
            call.reject("Invalid text");
            return;
        }

        File cacheDir = new File(getContext().getFilesDir(), "edge_tts_cache");
        String cleanText = text.trim();
        String safeVoice = voice != null ? voice : "jenny";

        executor.execute(() -> {
            try {
                EdgeTtsClient.SynthResult result = client.synthesizeWithCache(cacheDir, cleanText, safeVoice);
                JSObject ret = new JSObject();
                ret.put("base64", Base64.encodeToString(result.mp3Bytes, Base64.NO_WRAP));
                ret.put("cached", result.cached);
                call.resolve(ret);
            } catch (Exception e) {
                call.reject(e.getMessage() != null ? e.getMessage() : "Edge TTS unavailable");
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        super.handleOnDestroy();
    }
}
