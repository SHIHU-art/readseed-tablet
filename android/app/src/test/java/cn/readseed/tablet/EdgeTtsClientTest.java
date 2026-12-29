package cn.readseed.tablet;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.junit.Test;

public class EdgeTtsClientTest {

    @Test
    public void secMsGecV2MatchesNodeMsEdgeTtsGoldenVectors() {
        assertEquals(
            "E4BEBCEF36D6D402-42F1A44C8593F8E827E5EA3C7788E5506FFD98B0CB90377A0FB30790CB07C84A",
            EdgeTtsClient.hashSecMsGecV2("1338000000000000006A5AA1D4EAFF4E9FB37E23D68491D6F4")
        );
        assertEquals(
            "2CE6199B9A5B1FB4-83E36D0F84B77CB029426D518B67A261F2678E9A3B40B97EACBC7E39E4C6E45C",
            EdgeTtsClient.hashSecMsGecV2("1341150000000000006A5AA1D4EAFF4E9FB37E23D68491D6F4")
        );
    }

    @Test
    public void voiceMappingMatchesReadSeedStoryVoices() {
        EdgeTtsClient.VoiceSpec jenny = EdgeTtsClient.resolveVoiceSpec("jenny");
        assertEquals("en-US-AvaMultilingualNeural", jenny.voiceName);
        assertEquals("en-US", jenny.locale);

        EdgeTtsClient.VoiceSpec ana = EdgeTtsClient.resolveVoiceSpec("ana");
        assertEquals("en-US-AnaNeural", ana.voiceName);

        EdgeTtsClient.VoiceSpec sonia = EdgeTtsClient.resolveVoiceSpec("sonia");
        assertEquals("en-US-EmmaMultilingualNeural", sonia.voiceName);

        EdgeTtsClient.VoiceSpec maisie = EdgeTtsClient.resolveVoiceSpec("maisie");
        assertEquals("en-GB-HollieNeural", maisie.voiceName);
        assertEquals("en-GB", maisie.locale);
    }

    @Test
    public void escapesXmlAndBuildsValidSsml() {
        String ssml = EdgeTtsClient.buildSsml("Tom & Jerry's <best>", EdgeTtsClient.resolveVoiceSpec("jenny"));
        assertTrue(ssml.contains("Tom &amp; Jerry&apos;s &lt;best&gt;"));
        assertTrue(ssml.contains("en-US-AvaMultilingualNeural"));
    }

    @Test
    public void extractsBinaryAudioPayloadCleanly() {
        byte[] header = "\u0000\u0020X-RequestId:abc\r\nPath:audio\r\n".getBytes(StandardCharsets.UTF_8);
        byte[] payload = new byte[] { (byte) 0xFF, (byte) 0xF3, 0x64, (byte) 0xC4, 0x11, 0x22 };
        byte[] frame = new byte[header.length + payload.length];
        System.arraycopy(header, 0, frame, 0, header.length);
        System.arraycopy(payload, 0, frame, header.length, payload.length);

        byte[] extracted = EdgeTtsClient.extractAudioPayload(frame);
        assertNotNull(extracted);
        assertArrayEquals(payload, extracted);
        assertNull(EdgeTtsClient.extractAudioPayload("Path:turn.end\r\n".getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    public void readsExistingDiskCacheWithoutNetwork() throws Exception {
        File tmpDir = Files.createTempDirectory("readseed_tts_cache_test").toFile();
        try {
            EdgeTtsClient.VoiceSpec spec = EdgeTtsClient.resolveVoiceSpec("jenny");
            File cachedFile = new File(tmpDir, EdgeTtsClient.cacheKeyFor(spec, "a little brown bear") + ".mp3");
            byte[] fakeMp3 = new byte[512];
            fakeMp3[0] = (byte) 0xFF;
            fakeMp3[1] = (byte) 0xF3;
            try (FileOutputStream fos = new FileOutputStream(cachedFile)) {
                fos.write(fakeMp3);
            }

            EdgeTtsClient client = new EdgeTtsClient();
            EdgeTtsClient.SynthResult res = client.synthesizeWithCache(tmpDir, "A Little Brown Bear", "jenny");
            assertTrue(res.cached);
            assertArrayEquals(fakeMp3, res.mp3Bytes);
        } finally {
            File[] files = tmpDir.listFiles();
            if (files != null) {
                for (File f : files) f.delete();
            }
            tmpDir.delete();
        }
    }
}
