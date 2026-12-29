package cn.readseed.tablet;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Comparator;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicBoolean;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;
import okio.ByteString;

/**
 * Native Android Microsoft Edge Neural TTS client with Sec-MS-GEC v2 authentication,
 * automatic clock-skew retry, and permanent local disk cache.
 *
 * Synthesizes ANY arbitrary selected multi-word English phrase as a fresh standalone
 * whole-phrase neural MP3 using the exact same voice packs as ReadSeed stories
 * (Ava / Ana / Emma / Hollie) — never slicing from sentence audio and never word-by-word.
 */
public class EdgeTtsClient {

    public static final String TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
    public static final String WSS_URL =
        "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1";
    public static final String OUTPUT_FORMAT = "audio-24khz-48kbitrate-mono-mp3";
    private static final String EDGE_COPYRIGHT =
        "Copyright (C) Microsoft Corporation. All rights reserved.";
    private static final String SEC_MS_GEC_VERSION = "2-143.0.3650.96";
    private static final String USER_AGENT =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            + "(KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0";
    private static final String ORIGIN = "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold";
    private static final byte[] AUDIO_DELIM_BYTES = "Path:audio\r\n".getBytes(StandardCharsets.UTF_8);

    private static final int SWAP_FIRST_WORD = 0xEF0569FB;
    private static final int SWAP_FIRST_SUM = 0x76F50F34;
    private static final int SWAP_FIRST_PRODUCT = 0xC3EFEA97;
    private static final int SWAP_SECOND_WORD = 0xC31713DB;
    private static final int SWAP_SECOND_SUM = 0x1881CE3C;
    private static final int SWAP_SECOND_PRODUCT = 0x35BD1EC9;
    private static final int[] MIX_FIRST_WORD = { 0xCF98B111, 0x87085B9F, 0x12CEB96D, 0x257E1D83 };
    private static final int[] MIX_SECOND_WORD = { 0xA27416F5, 0xD38396FF, 0x7C932B89, 0xBFA49F69 };
    private static final char[] HEX_UPPER = "0123456789ABCDEF".toCharArray();
    private static final int MAX_CACHE_FILES = 800;
    private static final int MIN_VALID_MP3_BYTES = 300;

    private static volatile long clockOffsetMs = 0L;

    public static final class VoiceSpec {
        public final String voiceName;
        public final String locale;
        public final String rate;

        public VoiceSpec(String voiceName, String locale, String rate) {
            this.voiceName = voiceName;
            this.locale = locale;
            this.rate = rate;
        }
    }

    public static final class SynthResult {
        public final byte[] mp3Bytes;
        public final boolean cached;

        public SynthResult(byte[] mp3Bytes, boolean cached) {
            this.mp3Bytes = mp3Bytes;
            this.cached = cached;
        }
    }

    private static final class ClockSkewException extends IOException {
        final long serverTimeMs;

        ClockSkewException(long serverTimeMs) {
            super("Edge TTS HTTP 403 clock skew");
            this.serverTimeMs = serverTimeMs;
        }
    }

    private final OkHttpClient httpClient;

    public EdgeTtsClient() {
        this.httpClient = new OkHttpClient.Builder()
            .connectTimeout(5, TimeUnit.SECONDS)
            .readTimeout(8, TimeUnit.SECONDS)
            .writeTimeout(5, TimeUnit.SECONDS)
            .build();
    }

    public static VoiceSpec resolveVoiceSpec(String voiceKey) {
        if (voiceKey == null) {
            return new VoiceSpec("en-US-AvaMultilingualNeural", "en-US", "-4%");
        }
        switch (voiceKey.trim().toLowerCase(Locale.ROOT)) {
            case "ana":
                return new VoiceSpec("en-US-AnaNeural", "en-US", "+0%");
            case "sonia":
                return new VoiceSpec("en-US-EmmaMultilingualNeural", "en-US", "-4%");
            case "maisie":
                return new VoiceSpec("en-GB-HollieNeural", "en-GB", "-4%");
            case "jenny":
            default:
                return new VoiceSpec("en-US-AvaMultilingualNeural", "en-US", "-4%");
        }
    }

    /**
     * Exact Sec-MS-GEC v2 hash: "<CS64>-<SHA256>" matching msedge-tts v2.1.1 bit-for-bit.
     */
    public static String hashSecMsGecV2(String ticksAndToken) {
        byte[] message = (EDGE_COPYRIGHT + ticksAndToken).getBytes(StandardCharsets.UTF_8);
        byte[] digest = sha256(message);
        byte[] checksum = cs64(message, digest);
        return toUpperHex(checksum) + "-" + toUpperHex(digest);
    }

    public static String generateSecMsGec(long nowMs, long offsetMs) {
        long epochSec = Math.floorDiv(nowMs + offsetMs, 1000L);
        long ticks = epochSec + 11644473600L;
        long rounded = ticks - Math.floorMod(ticks, 300L);
        long windowsTicks = rounded * 10000000L;
        return hashSecMsGecV2(windowsTicks + TRUSTED_CLIENT_TOKEN);
    }

    private static byte[] cs64(byte[] message, byte[] digest) {
        int firstKey = readIntLE(digest, 0) | 1;
        int secondKey = readIntLE(digest, 4) | 1;

        int paddedLen = ((message.length + 7) / 8) * 8;
        byte[] padded = Arrays.copyOf(message, paddedLen);

        int swapSum = 0;
        int lastSwap = 0;
        int mix = 0;
        int mixSum = 0;

        for (int offset = 0; offset < paddedLen; offset += 8) {
            int firstWord = readIntLE(padded, offset);
            int secondWord = readIntLE(padded, offset + 4);
            int firstSwap = swapTerm(firstWord, firstKey, SWAP_FIRST_WORD, SWAP_FIRST_SUM, SWAP_FIRST_PRODUCT);
            lastSwap = swapTerm(secondWord, secondKey, SWAP_SECOND_WORD, SWAP_SECOND_SUM, SWAP_SECOND_PRODUCT);
            swapSum = swapSum + firstSwap + lastSwap;
            mix = swapAndMultiply((mix + firstWord) * firstKey, MIX_FIRST_WORD);
            mixSum = mixSum + mix;
            mix = swapAndMultiply((mix + secondWord) * secondKey, MIX_SECOND_WORD);
            mixSum = mixSum + mix;
        }

        byte[] out = new byte[8];
        writeIntLE(out, 0, lastSwap ^ mix);
        writeIntLE(out, 4, swapSum ^ mixSum);
        return out;
    }

    private static int swapTerm(int word, int key, int sw, int ss, int sp) {
        int sum = (word * key) + (Integer.rotateLeft(word, 16) * sw);
        int product = Integer.rotateLeft(sum, 16) * ss;
        return (Integer.rotateLeft(product, 16) * sp) + product;
    }

    private static int swapAndMultiply(int value, int[] multipliers) {
        int v = value;
        for (int m : multipliers) {
            v = Integer.rotateLeft(v, 16) * m;
        }
        return v;
    }

    private static int readIntLE(byte[] buf, int offset) {
        return (buf[offset] & 0xFF)
            | ((buf[offset + 1] & 0xFF) << 8)
            | ((buf[offset + 2] & 0xFF) << 16)
            | ((buf[offset + 3] & 0xFF) << 24);
    }

    private static void writeIntLE(byte[] buf, int offset, int value) {
        buf[offset] = (byte) (value & 0xFF);
        buf[offset + 1] = (byte) ((value >>> 8) & 0xFF);
        buf[offset + 2] = (byte) ((value >>> 16) & 0xFF);
        buf[offset + 3] = (byte) ((value >>> 24) & 0xFF);
    }

    public static byte[] sha256(byte[] input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return md.digest(input);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }

    public static String toUpperHex(byte[] bytes) {
        char[] out = new char[bytes.length * 2];
        for (int i = 0; i < bytes.length; i++) {
            int v = bytes[i] & 0xFF;
            out[i * 2] = HEX_UPPER[v >>> 4];
            out[i * 2 + 1] = HEX_UPPER[v & 0x0F];
        }
        return new String(out);
    }

    public static String escapeXml(String input) {
        if (input == null) return "";
        StringBuilder sb = new StringBuilder(input.length() + 16);
        for (int i = 0; i < input.length(); i++) {
            char c = input.charAt(i);
            switch (c) {
                case '&':
                    sb.append("&amp;");
                    break;
                case '<':
                    sb.append("&lt;");
                    break;
                case '>':
                    sb.append("&gt;");
                    break;
                case '"':
                    sb.append("&quot;");
                    break;
                case '\'':
                    sb.append("&apos;");
                    break;
                default:
                    if (c >= 0x20 || c == '\t' || c == '\n' || c == '\r') {
                        sb.append(c);
                    }
                    break;
            }
        }
        return sb.toString();
    }

    public static String buildSsml(String text, VoiceSpec spec) {
        String safeText = escapeXml(text.trim());
        return "<speak version=\"1.0\" xmlns=\"http://www.w3.org/2001/10/synthesis\" "
            + "xmlns:mstts=\"https://www.w3.org/2001/mstts\" xml:lang=\""
            + spec.locale
            + "\"><voice name=\""
            + spec.voiceName
            + "\"><prosody pitch=\"+0Hz\" rate=\""
            + spec.rate
            + "\" volume=\"100.0\">"
            + safeText
            + "</prosody></voice></speak>";
    }

    public static byte[] extractAudioPayload(byte[] frame) {
        if (frame == null || frame.length <= AUDIO_DELIM_BYTES.length) {
            return null;
        }
        int idx = indexOfBytes(frame, AUDIO_DELIM_BYTES);
        if (idx < 0) return null;
        int start = idx + AUDIO_DELIM_BYTES.length;
        if (start >= frame.length) return null;
        return Arrays.copyOfRange(frame, start, frame.length);
    }

    private static int indexOfBytes(byte[] haystack, byte[] needle) {
        int limit = haystack.length - needle.length;
        outer:
        for (int i = 0; i <= limit; i++) {
            for (int j = 0; j < needle.length; j++) {
                if (haystack[i + j] != needle[j]) {
                    continue outer;
                }
            }
            return i;
        }
        return -1;
    }

    public static String cacheKeyFor(VoiceSpec spec, String text) {
        String raw = spec.voiceName + "::" + spec.rate + "::" + text.trim().toLowerCase(Locale.ROOT);
        return toUpperHex(sha256(raw.getBytes(StandardCharsets.UTF_8))).toLowerCase(Locale.ROOT);
    }

    public SynthResult synthesizeWithCache(File cacheDir, String text, String voiceKey) throws IOException {
        if (text == null || text.trim().isEmpty()) {
            throw new IOException("Empty text");
        }
        String cleanText = text.trim();
        VoiceSpec spec = resolveVoiceSpec(voiceKey);

        File cacheFile = null;
        if (cacheDir != null) {
            if (!cacheDir.exists()) {
                cacheDir.mkdirs();
            }
            cacheFile = new File(cacheDir, cacheKeyFor(spec, cleanText) + ".mp3");
            if (cacheFile.isFile() && cacheFile.length() >= MIN_VALID_MP3_BYTES) {
                byte[] cachedBytes = readAllBytes(cacheFile);
                if (cachedBytes.length >= MIN_VALID_MP3_BYTES) {
                    // Refresh timestamp for LRU eviction
                    cacheFile.setLastModified(System.currentTimeMillis());
                    return new SynthResult(cachedBytes, true);
                }
            }
        }

        byte[] mp3Bytes = synthesizeOnlineWithRetry(cleanText, spec);
        if (mp3Bytes.length < MIN_VALID_MP3_BYTES) {
            throw new IOException("Synthesized MP3 too small: " + mp3Bytes.length);
        }

        if (cacheFile != null) {
            writeCacheFileAtomically(cacheDir, cacheFile, mp3Bytes);
        }
        return new SynthResult(mp3Bytes, false);
    }

    private byte[] synthesizeOnlineWithRetry(String text, VoiceSpec spec) throws IOException {
        try {
            return synthesizeOnlineOnce(text, spec);
        } catch (ClockSkewException skew) {
            clockOffsetMs = skew.serverTimeMs - System.currentTimeMillis();
            return synthesizeOnlineOnce(text, spec);
        }
    }

    private byte[] synthesizeOnlineOnce(String text, VoiceSpec spec) throws IOException {
        String connectionId = UUID.randomUUID().toString();
        String secMsGec = generateSecMsGec(System.currentTimeMillis(), clockOffsetMs);
        String url = WSS_URL
            + "?TrustedClientToken=" + TRUSTED_CLIENT_TOKEN
            + "&Sec-MS-GEC=" + secMsGec
            + "&Sec-MS-GEC-Version=" + SEC_MS_GEC_VERSION
            + "&ConnectionId=" + connectionId;

        String requestId = UUID.randomUUID().toString().replace("-", "");
        String configMsg = "Content-Type:application/json; charset=utf-8\r\n"
            + "Path:speech.config\r\n\r\n"
            + "{\"context\":{\"synthesis\":{\"audio\":{"
            + "\"metadataoptions\":{\"sentenceBoundaryEnabled\":\"false\",\"wordBoundaryEnabled\":\"false\"},"
            + "\"outputFormat\":\"" + OUTPUT_FORMAT + "\""
            + "}}}}";
        String ssmlMsg = "X-RequestId:" + requestId + "\r\n"
            + "Content-Type:application/ssml+xml\r\n"
            + "Path:ssml\r\n\r\n"
            + buildSsml(text, spec);

        Request req = new Request.Builder()
            .url(url)
            .header("User-Agent", USER_AGENT)
            .header("Origin", ORIGIN)
            .build();

        CompletableFuture<byte[]> future = new CompletableFuture<>();
        ByteArrayOutputStream audioOut = new ByteArrayOutputStream(8192);
        AtomicBoolean completed = new AtomicBoolean(false);

        WebSocket ws = httpClient.newWebSocket(req, new WebSocketListener() {
            @Override
            public void onOpen(WebSocket webSocket, Response response) {
                boolean sentConfig = webSocket.send(configMsg);
                boolean sentSsml = sentConfig && webSocket.send(ssmlMsg);
                if (!sentSsml) {
                    future.completeExceptionally(new IOException("Failed to send Edge TTS messages"));
                    webSocket.close(1011, "send failed");
                }
            }

            @Override
            public void onMessage(WebSocket webSocket, String message) {
                if (message != null && message.contains("Path:turn.end")) {
                    if (completed.compareAndSet(false, true)) {
                        future.complete(audioOut.toByteArray());
                        webSocket.close(1000, "done");
                    }
                }
            }

            @Override
            public void onMessage(WebSocket webSocket, ByteString bytes) {
                if (completed.get() || bytes == null) return;
                byte[] payload = extractAudioPayload(bytes.toByteArray());
                if (payload != null && payload.length > 0) {
                    synchronized (audioOut) {
                        audioOut.write(payload, 0, payload.length);
                    }
                }
            }

            @Override
            public void onClosing(WebSocket webSocket, int code, String reason) {
                webSocket.close(1000, null);
                if (!completed.get()) {
                    future.completeExceptionally(new IOException("Edge TTS closed before turn.end: " + code));
                }
            }

            @Override
            public void onFailure(WebSocket webSocket, Throwable t, Response response) {
                if (completed.get()) return;
                if (response != null && response.code() == 403) {
                    String serverDate = response.header("Date");
                    Long parsedMs = parseHttpDate(serverDate);
                    if (parsedMs != null) {
                        future.completeExceptionally(new ClockSkewException(parsedMs));
                        return;
                    }
                }
                future.completeExceptionally(
                    t instanceof IOException ? t : new IOException("Edge TTS WebSocket failure", t)
                );
            }
        });

        try {
            return future.get(9, TimeUnit.SECONDS);
        } catch (TimeoutException e) {
            ws.cancel();
            throw new IOException("Edge TTS synthesis timed out", e);
        } catch (InterruptedException e) {
            ws.cancel();
            Thread.currentThread().interrupt();
            throw new IOException("Edge TTS interrupted", e);
        } catch (ExecutionException e) {
            ws.cancel();
            Throwable cause = e.getCause();
            if (cause instanceof ClockSkewException) {
                throw (ClockSkewException) cause;
            }
            if (cause instanceof IOException) {
                throw (IOException) cause;
            }
            throw new IOException("Edge TTS synthesis failed", cause);
        }
    }

    private static Long parseHttpDate(String header) {
        if (header == null || header.trim().isEmpty()) return null;
        try {
            SimpleDateFormat fmt = new SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss zzz", Locale.US);
            fmt.setTimeZone(TimeZone.getTimeZone("GMT"));
            Date parsed = fmt.parse(header.trim());
            return parsed != null ? parsed.getTime() : null;
        } catch (ParseException e) {
            return null;
        }
    }

    private static byte[] readAllBytes(File file) throws IOException {
        try (FileInputStream fis = new FileInputStream(file);
             ByteArrayOutputStream bos = new ByteArrayOutputStream((int) Math.max(512, file.length()))) {
            byte[] buf = new byte[4096];
            int n;
            while ((n = fis.read(buf)) >= 0) {
                if (n > 0) bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        }
    }

    private static void writeCacheFileAtomically(File cacheDir, File target, byte[] data) {
        File tmp = new File(cacheDir, target.getName() + "." + UUID.randomUUID().toString() + ".tmp");
        try (FileOutputStream fos = new FileOutputStream(tmp)) {
            fos.write(data);
            fos.flush();
        } catch (IOException ignored) {
            tmp.delete();
            return;
        }
        if (!tmp.renameTo(target)) {
            tmp.delete();
        }
        trimCacheIfNeeded(cacheDir);
    }

    private static void trimCacheIfNeeded(File cacheDir) {
        File[] files = cacheDir.listFiles((dir, name) -> name.endsWith(".mp3"));
        if (files == null || files.length <= MAX_CACHE_FILES) return;
        Arrays.sort(files, Comparator.comparingLong(File::lastModified));
        int toDelete = files.length - MAX_CACHE_FILES;
        for (int i = 0; i < toDelete; i++) {
            files[i].delete();
        }
    }
}
