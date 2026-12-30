package app.dennis;

import android.app.*;
import android.content.*;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.util.Base64;
import android.view.WindowManager;
import android.webkit.*;
import java.io.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/** Hosts the WebView, downloads the model and connects the page to Brain. */
public final class MainActivity extends Activity {
  static final String HOME = "https://dennis.invalid/",
      NAME = "gemma-4-E2B-it.litertlm",
      SHA = "3bbd6af6e175fec302cf1a0ebbbf13a0dd15a446215e20abec980042d9f27415",
      FROM =
          "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/" + NAME;
  static final long SIZE = 2481831936L;
  static final int PICK_PICTURE = 1, PICK_MODEL = 2;

  private WebView web;
  private Brain brain;
  private ValueCallback<Uri[]> chooser;
  private boolean ready, busy;
  private final List<JSONObject> shared = new ArrayList<>();
  private final ExecutorService work = Executors.newSingleThreadExecutor(),
      files = Executors.newSingleThreadExecutor();
  private final Handler ui = new Handler(Looper.getMainLooper());
  private volatile String modelState = "", modelNote = "";
  private volatile long got;
  private volatile boolean checking;

  @Override
  protected void onCreate(Bundle b) {
    super.onCreate(b);
    brain = new Brain(model().getPath(), getCacheDir().getPath(), 4);
    web = new WebView(this);
    setContentView(web);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setTextZoom(100);
    web.setBackgroundColor(night() ? 0xff1c0a12 : 0xffffffff);
    web.addJavascriptInterface(new Bridge(), "DennisNative");
    web.setWebViewClient(
        new WebViewClient() {
          // Serves app assets only. The page has no internet access.
          @Override
          public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            String u = r.getUrl().toString();
            if (u.startsWith("blob:") || u.startsWith("data:")) return null;
            try {
              if (u.startsWith(HOME)) {
                String p = r.getUrl().getPath().substring(1);
                if (p.isEmpty()) p = "index.html";
                if (p.matches("[\\w.]+"))
                  return new WebResourceResponse(
                      p.endsWith(".js")
                          ? "text/javascript"
                          : p.endsWith(".woff2") ? "font/woff2" : "text/html",
                      p.endsWith(".woff2") ? null : "utf-8",
                      getAssets().open(p));
              }
            } catch (IOException e) {
            }
            return new WebResourceResponse(
                "text/plain",
                "utf-8",
                404,
                "Not found",
                new HashMap<>(),
                new ByteArrayInputStream(new byte[0]));
          }

          @Override
          public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return !r.getUrl().toString().startsWith(HOME);
          }

          @Override
          public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            recreate();
            return true;
          }
        });
    web.setWebChromeClient(
        new WebChromeClient() {
          @Override
          public boolean onShowFileChooser(
              WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (chooser != null) chooser.onReceiveValue(null);
            chooser = cb;
            try {
              startActivityForResult(
                  new Intent(Intent.ACTION_GET_CONTENT)
                      .addCategory(Intent.CATEGORY_OPENABLE)
                      .setType("image/*")
                      .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true),
                  PICK_PICTURE);
            } catch (ActivityNotFoundException e) {
              chooser = null;
              return false;
            }
            return true;
          }
        });
    web.loadUrl(HOME);
    if (b == null) take(getIntent());
  }

  private boolean night() {
    return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
        == Configuration.UI_MODE_NIGHT_YES;
  }

  private File dir() {
    File d = getExternalFilesDir(null);
    return d != null ? d : getFilesDir();
  }

  /** The verified model file. */
  private File model() {
    return new File(dir(), NAME);
  }

  /** The model while it is downloading or being checked. */
  private File part() {
    return new File(dir(), NAME + ".part");
  }

  private boolean haveModel() {
    return model().length() == SIZE;
  }

  /** Calls a function on window with the given arguments. */
  private void js(String fn, Object... a) {
    StringBuilder s = new StringBuilder("window." + fn + "&&window." + fn + "(");
    for (int i = 0; i < a.length; i++)
      s.append(i > 0 ? "," : "")
          .append(a[i] instanceof String ? JSONObject.quote((String) a[i]) : String.valueOf(a[i]));
    String c = s.append(")").toString().replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
    ui.post(() -> {
      if (web != null) web.evaluateJavascript(c, null);
    });
  }

  @Override
  protected void onNewIntent(Intent i) {
    super.onNewIntent(i);
    setIntent(i);
    take(i);
  }

  /** Reads text or pictures shared from another app. */
  private void take(Intent i) {
    if (i == null
        || i.getAction() == null
        || !i.getAction().startsWith("android.intent.action.SEND")) return;
    List<Uri> us = new ArrayList<>();
    String text = i.getStringExtra(Intent.EXTRA_TEXT);
    if (Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) {
      ArrayList<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
      if (l != null) us.addAll(l);
    } else {
      Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
      if (u != null) us.add(u);
    }
    files.execute(() -> {
      try {
        JSONObject o = new JSONObject();
        JSONArray pics = new JSONArray();
        String t = "";
        for (Uri u : us) {
          if (!"content".equals(u.getScheme())) continue;
          String ty = String.valueOf(getContentResolver().getType(u));
          if (ty.startsWith("image/")) {
            if (pics.length() < 4) pics.put(picture(u));
          } else if (t.isEmpty() && (ty.startsWith("text/") || String.valueOf(u).endsWith(".txt")))
            t = read(u);
        }
        if (t.isEmpty() && text != null) t = text;
        o.put(
            "text", t.length() > 14000 ? t.substring(t.indexOf('\n', t.length() - 14000) + 1) : t);
        o.put("pics", pics);
        ui.post(() -> {
          shared.add(o);
          handOver();
        });
      } catch (Throwable e) {
        js("dennisSay", "I could not open what you shared.");
      }
    });
  }

  /** Reads a shared text file, up to 6 MB. */
  private String read(Uri u) throws IOException {
    try (InputStream in = getContentResolver().openInputStream(u)) {
      ByteArrayOutputStream o = new ByteArrayOutputStream();
      byte[] b = new byte[65536];
      int n;
      while ((n = in.read(b)) > 0) {
        o.write(b, 0, n);
        if (o.size() > 6 << 20) break;
      }
      return o.toString("UTF-8");
    }
  }

  /** Scales a picture down and returns it as base64 JPEG. */
  private String picture(Uri u) throws IOException {
    BitmapFactory.Options o = new BitmapFactory.Options();
    o.inJustDecodeBounds = true;
    try (InputStream in = getContentResolver().openInputStream(u)) {
      BitmapFactory.decodeStream(in, null, o);
    }
    int big = Math.max(o.outWidth, o.outHeight);
    if (big <= 0) throw new IOException("picture");
    o.inJustDecodeBounds = false;
    o.inSampleSize = Math.max(1, Integer.highestOneBit(big / 1600));
    Bitmap m;
    try (InputStream in = getContentResolver().openInputStream(u)) {
      m = BitmapFactory.decodeStream(in, null, o);
    }
    if (m == null) throw new IOException("picture");
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    m.compress(Bitmap.CompressFormat.JPEG, 90, out);
    return Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
  }

  /** Passes shared items to the page once it has loaded. */
  private void handOver() {
    if (!ready) return;
    for (JSONObject o : shared) js("dennisShared", o.toString());
    shared.clear();
  }

  private DownloadManager dm() {
    return (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
  }

  private SharedPreferences prefs() {
    return getSharedPreferences("dennis", MODE_PRIVATE);
  }

  private final Runnable tick =
      new Runnable() {
        public void run() {
          look();
          js("dennisModel", state());
          if (!haveModel() && !isDestroyed()) ui.postDelayed(this, 1000);
        }
      };

  /** Reads the download progress. */
  private void look() {
    if (haveModel() || checking) return;
    long id = prefs().getLong("dl", -1);
    if (id < 0) return;
    try (Cursor c = dm().query(new DownloadManager.Query().setFilterById(id))) {
      if (c == null || !c.moveToFirst()) {
        prefs().edit().remove("dl").apply();
        modelState = "";
        return;
      }
      int st = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)),
          why = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
      got =
          Math.max(
              0,
              c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR)));
      if (st == DownloadManager.STATUS_SUCCESSFUL) {
        prefs().edit().remove("dl").apply();
        check();
      } else if (st == DownloadManager.STATUS_FAILED) {
        prefs().edit().remove("dl").apply();
        dm().remove(id);
        modelState = "failed";
        modelNote =
            why == DownloadManager.ERROR_INSUFFICIENT_SPACE
                ? "There is not enough space on the phone."
                : "The download stopped. Check your internet and try again.";
      } else if (st == DownloadManager.STATUS_PAUSED) {
        modelState = "paused";
        modelNote =
            why == DownloadManager.PAUSED_QUEUED_FOR_WIFI
                ? "Waiting for Wi-Fi"
                : "Waiting for internet";
      } else modelState = "loading";
    }
  }

  /** Verifies size and SHA-256 before the model is used. */
  private void check() {
    checking = true;
    modelState = "checking";
    files.execute(() -> {
      try {
        MessageDigest m = MessageDigest.getInstance("SHA-256");
        File f = part();
        long n = 0;
        try (InputStream in = new FileInputStream(f)) {
          byte[] b = new byte[1 << 20];
          int k;
          while ((k = in.read(b)) > 0) {
            m.update(b, 0, k);
            n += k;
            got = n;
          }
        }
        StringBuilder h = new StringBuilder();
        for (byte x : m.digest()) h.append(String.format("%02x", x));
        if (n == SIZE && h.toString().equals(SHA) && f.renameTo(model())) modelState = "ready";
        else {
          f.delete();
          modelState = "failed";
          modelNote = "The file was not complete, so I removed it. Please try again.";
        }
      } catch (Throwable e) {
        modelState = "failed";
        modelNote = "The file could not be read. Please try again.";
      }
      checking = false;
      js("dennisModel", state());
    });
  }

  /** Model status for the page. */
  private String state() {
    try {
      return new JSONObject()
          .put("state", haveModel() ? "ready" : modelState)
          .put("note", modelNote)
          .put("got", got)
          .put("size", SIZE)
          .toString();
    } catch (JSONException e) {
      return "{}";
    }
  }

  /** Checks for enough free space for the model and its cache. */
  private boolean room() {
    if (dir().getUsableSpace() > SIZE + 1300000000L) return true;
    modelState = "failed";
    modelNote = "Free up about 4 GB on the phone first.";
    return false;
  }

  /** Imports a model file chosen by the user. */
  private void copyIn(Uri u) {
    if (!room()) return;
    checking = true;
    modelState = "copying";
    got = 0;
    files.execute(() -> {
      try (InputStream in = getContentResolver().openInputStream(u);
          OutputStream o = new FileOutputStream(part())) {
        byte[] b = new byte[1 << 20];
        int k;
        long n = 0;
        while ((k = in.read(b)) > 0) {
          o.write(b, 0, k);
          n += k;
          got = n;
          if (n > SIZE) break;
        }
      } catch (Throwable e) {
        part().delete();
        checking = false;
        modelState = "failed";
        modelNote = "That file could not be copied.";
        return;
      }
      check();
    });
  }

  @Override
  protected void onActivityResult(int q, int r, Intent d) {
    super.onActivityResult(q, r, d);
    if (q == PICK_MODEL) {
      if (r == RESULT_OK && d != null && d.getData() != null) copyIn(d.getData());
      return;
    }
    if (q != PICK_PICTURE || chooser == null) return;
    List<Uri> l = new ArrayList<>();
    if (r == RESULT_OK && d != null) {
      if (d.getClipData() != null)
        for (int i = 0; i < d.getClipData().getItemCount(); i++)
          l.add(d.getClipData().getItemAt(i).getUri());
      else if (d.getData() != null) l.add(d.getData());
    }
    chooser.onReceiveValue(l.isEmpty() ? null : l.toArray(new Uri[0]));
    chooser = null;
  }

  /** Keeps the screen on while an answer is written. */
  private void awake(boolean on) {
    ui.post(() -> {
      busy = on;
      if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
      else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    });
  }

  /** Methods available to the page as window.DennisNative. */
  final class Bridge {
    @JavascriptInterface
    public void ready() {
      ui.post(() -> {
        ready = true;
        if (part().exists() && prefs().getLong("dl", -1) < 0 && !checking && !haveModel()) {
          if (part().length() == SIZE) check();
          else part().delete();
        }
        ui.removeCallbacks(tick);
        tick.run();
        handOver();
      });
    }

    @JavascriptInterface
    public String model() {
      return state();
    }

    @JavascriptInterface
    public void download(boolean anyInternet) {
      ui.post(() -> {
        if (haveModel() || checking || !room()) return;
        long old = prefs().getLong("dl", -1);
        if (old >= 0) dm().remove(old);
        part().delete();
        got = 0;
        try {
          long id =
              dm().enqueue(
                      new DownloadManager.Request(Uri.parse(FROM))
                          .setTitle("Dennis: Gemma model")
                          .setAllowedOverMetered(anyInternet)
                          .setAllowedOverRoaming(false)
                          .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
                          .setDestinationInExternalFilesDir(
                              MainActivity.this, null, NAME + ".part"));
          prefs().edit().putLong("dl", id).apply();
          modelState = "loading";
          modelNote = "";
        } catch (Throwable e) {
          modelState = "failed";
          modelNote = "This phone would not start the download.";
        }
      });
    }

    @JavascriptInterface
    public void pickModel() {
      ui.post(() -> {
        try {
          startActivityForResult(
              new Intent(Intent.ACTION_OPEN_DOCUMENT)
                  .addCategory(Intent.CATEGORY_OPENABLE)
                  .setType("*/*"),
              PICK_MODEL);
        } catch (ActivityNotFoundException e) {
          modelNote = "No file picker on this phone.";
        }
      });
    }

    @JavascriptInterface
    public void copy(String t) {
      ui.post(() ->
          ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE))
              .setPrimaryClip(ClipData.newPlainText("Dennis", t)));
    }

    @JavascriptInterface
    public void stop() {
      brain.stop();
    }

    @JavascriptInterface
    public void ask(int id, String prompt, String schema, String pictures) {
      awake(true);
      work.execute(() -> {
        try {
          List<byte[]> ps = new ArrayList<>();
          JSONArray a = new JSONArray(pictures);
          for (int i = 0; i < a.length(); i++)
            ps.add(Base64.decode(a.getString(i), Base64.DEFAULT));
          long[] last = {0};
          brain.ask(
              prompt,
              schema.isEmpty() ? null : schema,
              ps,
              new Brain.Listener() {
                public void text(String s) {
                  long n = SystemClock.uptimeMillis();
                  if (n - last[0] > 250) {
                    last[0] = n;
                    js("dennisReply", id, "text", s);
                  }
                }

                public void done(String s) {
                  js("dennisReply", id, "done", s);
                }

                public void failed(String w) {
                  js("dennisReply", id, "failed", w);
                }
              });
        } catch (Throwable e) {
          js("dennisReply", id, "failed", String.valueOf(e.getMessage()));
        }
        awake(false);
      });
    }
  }

  /** Unloads the model when the system is low on memory. */
  @Override
  public void onTrimMemory(int level) {
    super.onTrimMemory(level);
    if (level >= TRIM_MEMORY_BACKGROUND && !busy) work.execute(brain::sleep);
  }

  @Override
  protected void onDestroy() {
    ui.removeCallbacks(tick);
    brain.stop();
    work.execute(brain::sleep);
    work.shutdown();
    files.shutdown();
    if (web != null) {
      WebView w = web;
      web = null;
      w.destroy();
    }
    super.onDestroy();
  }
}
