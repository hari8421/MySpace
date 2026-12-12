package app.stillroom.android;

import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.provider.OpenableColumns;
import android.webkit.WebResourceResponse;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/** Short-lived handles for files the user selects in Android's document picker. */
final class DocumentFiles {
    private final ContentResolver resolver;
    private final Map<String, Map<String, Uri>> batches = new ConcurrentHashMap<>();
    private static final String[] COLUMNS = {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME,
            Document.COLUMN_MIME_TYPE, Document.COLUMN_SIZE, Document.COLUMN_LAST_MODIFIED};

    DocumentFiles(ContentResolver resolver) { this.resolver = resolver; }

    JSONObject select(Intent result, boolean folder, String kind) throws Exception {
        String batch = UUID.randomUUID().toString();
        JSONArray files = new JSONArray();
        Map<String, Uri> grants = new HashMap<>();
        if (folder) {
            Uri root = result.getData();
            if (!isContent(root) || !DocumentsContract.isTreeUri(root)) throw new IOException("Folder unavailable");
            readTree(root, files, grants, batch);
        } else if (result.getClipData() != null) {
            for (int i = 0; i < result.getClipData().getItemCount(); i++) {
                readFile(result.getClipData().getItemAt(i).getUri(), files, grants, batch);
            }
        } else {
            readFile(result.getData(), files, grants, batch);
        }
        JSONObject resultInfo = new JSONObject().put("kind",kind).put("batch",batch).put("files",files);
        batches.put(batch, grants);
        return resultInfo;
    }

    static boolean isContent(Uri uri) { return uri != null && "content".equals(uri.getScheme()); }

    private void readFile(Uri uri, JSONArray files, Map<String, Uri> grants, String batch) throws Exception {
        if (!isContent(uri)) throw new IOException("Unrecognized document");
        try (Cursor row = resolver.query(uri, null, null, null, null)) {
            if (row == null || !row.moveToFirst()) throw new IOException("Document unavailable");
            String name = string(row, OpenableColumns.DISPLAY_NAME, "Document");
            add(files, grants, batch, uri, name, "", resolver.getType(uri),
                    number(row, OpenableColumns.SIZE), number(row, Document.COLUMN_LAST_MODIFIED));
        }
    }

    private void readTree(Uri tree, JSONArray files, Map<String, Uri> grants, String batch) throws Exception {
        String rootId = DocumentsContract.getTreeDocumentId(tree);
        Uri root = DocumentsContract.buildDocumentUriUsingTree(tree, rootId);
        String rootName = "Music";
        try (Cursor c = resolver.query(root, new String[]{Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst()) rootName = c.getString(0);
        }
        ArrayDeque<String[]> dirs = new ArrayDeque<>();
        Set<String> visited = new HashSet<>();
        dirs.add(new String[]{rootId, rootName});
        while (!dirs.isEmpty()) {
            String[] dir = dirs.removeFirst();
            if (!visited.add(dir[0])) continue;
            Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, dir[0]);
            try (Cursor c = resolver.query(children, COLUMNS, null, null, null)) {
                if (c == null) throw new IOException("Could not read folder");
                while (c.moveToNext()) {
                    String id = c.getString(0), name = c.getString(1), mime = c.getString(2);
                    String path = dir[1] + "/" + name;
                    if (Document.MIME_TYPE_DIR.equals(mime)) {
                        dirs.add(new String[]{id, path});
                    } else if ((mime != null && mime.startsWith("audio/")) ||
                            name.matches("(?i).*\\.(mp3|wav|m4a|aac|flac|ogg|opus|aif|aiff|alac|weba)$")) {
                        add(files, grants, batch, DocumentsContract.buildDocumentUriUsingTree(tree, id),
                                name, path, mime, c.getLong(3), c.getLong(4));
                    }
                }
            }
        }
    }

    private static void add(JSONArray files, Map<String, Uri> grants, String batch, Uri uri,
                            String name, String path, String mime, long size, long modified) throws JSONException {
        String id = UUID.randomUUID().toString();
        grants.put(id, uri);
        files.put(new JSONObject().put("token", batch + "." + id).put("name", name)
                .put("webkitRelativePath", path).put("type", mime == null ? "" : mime)
                .put("size", size).put("lastModified", modified));
    }

    WebResourceResponse open(String token) throws IOException {
        String[] parts = token.split("\\.", 2);
        Map<String, Uri> batch = parts.length == 2 ? batches.get(parts[0]) : null;
        Uri uri = batch == null ? null : batch.get(parts[1]);
        if (uri == null) return null;
        InputStream stream = resolver.openInputStream(uri);
        if (stream == null) return null;
        String type = resolver.getType(uri);
        // The picker supplies data to fetch(). Navigation to picked files is blocked.
        WebResourceResponse response = new WebResourceResponse(type == null ? "application/octet-stream" : type, null, stream);
        Map<String,String> headers = new HashMap<>();
        headers.put("Cache-Control","no-store");
        headers.put("Content-Security-Policy","sandbox; default-src 'none'");
        headers.put("X-Content-Type-Options","nosniff");
        response.setResponseHeaders(headers);
        return response;
    }

    void release(String id) { batches.remove(id); }

    private static String string(Cursor c, String key, String fallback) {
        int i = c.getColumnIndex(key);
        return i < 0 || c.isNull(i) ? fallback : c.getString(i);
    }
    private static long number(Cursor c, String key) {
        int i = c.getColumnIndex(key);
        return i < 0 || c.isNull(i) ? 0 : c.getLong(i);
    }
}
