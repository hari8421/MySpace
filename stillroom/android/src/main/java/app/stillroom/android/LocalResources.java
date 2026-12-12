package app.stillroom.android;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class LocalResources {
    static final String ORIGIN = "https://appassets.androidplatform.net";
    static final String HOME = ORIGIN + "/assets/index.html";
    private static final Pattern RANGE = Pattern.compile("bytes=(\\d*)-(\\d*)");
    private final Context context;
    private final WebViewAssetLoader loader;
    private final DocumentFiles documents;

    LocalResources(Context context, DocumentFiles documents) {
        this.context = context;
        this.documents = documents;
        loader = new WebViewAssetLoader.Builder().addPathHandler("/assets/",
                new WebViewAssetLoader.AssetsPathHandler(context)).build();
    }

    static boolean local(Uri uri) {
        return "https".equals(uri.getScheme()) && "appassets.androidplatform.net".equals(uri.getEncodedAuthority());
    }

    WebResourceResponse respond(WebResourceRequest request) {
        Uri uri = request.getUrl();
        if (!local(uri) || !"GET".equals(request.getMethod())) return missing();
        String path = uri.getPath();
        if (path == null) return missing();
        try {
            if (path.startsWith("/selected/") && !request.isForMainFrame()) {
                WebResourceResponse response = documents.open(path.substring("/selected/".length()));
                return response == null ? missing() : response;
            }
            if (path.matches("/assets/audio/[a-z-]+\\.m4a")) {
                String range = null;
                for (Map.Entry<String,String> header : request.getRequestHeaders().entrySet()) {
                    if ("Range".equalsIgnoreCase(header.getKey())) range = header.getValue();
                }
                return audio(path.substring("/assets/".length()), range);
            }
            WebResourceResponse response = loader.shouldInterceptRequest(uri);
            if (response == null || response.getData() == null) return missing();
            if (path.endsWith(".js")) response.setMimeType("application/javascript");
            if (path.equals("/assets/index.html")) {
                response.setResponseHeaders(Collections.singletonMap("Content-Security-Policy",
                        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
                        "img-src 'self' data:; media-src 'self' blob:; connect-src 'self' blob:; " +
                        "frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"));
            }
            return response;
        } catch (IOException | SecurityException | NumberFormatException e) {
            return missing();
        }
    }

    private WebResourceResponse audio(String path, String range) throws IOException {
        try (AssetFileDescriptor descriptor = context.getAssets().openFd(path)) {
            int length = (int) descriptor.getLength();
            int start = 0, end = length - 1;
            boolean partial = false;
            Map<String,String> headers = new HashMap<>();
            headers.put("Accept-Ranges","bytes");
            Matcher match = RANGE.matcher(range == null ? "" : range);
            if (match.matches() && !(match.group(1).isEmpty() && match.group(2).isEmpty())) {
                partial = true;
                if (match.group(1).isEmpty()) start = Math.max(0, length - Integer.parseInt(match.group(2)));
                else {
                    start = Integer.parseInt(match.group(1));
                    if (!match.group(2).isEmpty()) end = (int)Math.min(end, Long.parseLong(match.group(2)));
                }
                if (start > end || start >= length) {
                    headers.put("Content-Range","bytes */" + length);
                    return new WebResourceResponse("audio/mp4", null, 416, "Range Not Satisfiable", headers, null);
                }
                headers.put("Content-Range", "bytes " + start + "-" + end + "/" + length);
            }
            // The three bundled soundscapes are each smaller than one megabyte.
            byte[] bytes = new byte[end - start + 1];
            try (InputStream in = descriptor.createInputStream()) {
                java.io.DataInputStream data = new java.io.DataInputStream(in);
                int skipped = data.skipBytes(start);
                if (skipped != start) throw new IOException("Incomplete audio range");
                data.readFully(bytes);
            }
            headers.put("Content-Length", String.valueOf(bytes.length));
            return new WebResourceResponse("audio/mp4", null, partial ? 206 : 200,
                    partial ? "Partial Content" : "OK", headers, new ByteArrayInputStream(bytes));
        }
    }

    private static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",
                Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
}
