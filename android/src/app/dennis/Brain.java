package app.dennis;

import com.google.ai.edge.litertlm.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;

/** Runs Gemma on the device with LiteRT-LM. Free of Android classes so it can be tested on a computer. */
public final class Brain {
  /** Receives the text so far, the final text, or an error. */
  public interface Listener {
    void text(String soFar);

    void done(String all);

    void failed(String why);
  }

  private Engine engine;
  private boolean canSee;
  private volatile Conversation talk;
  private volatile boolean stopped;
  private final String model, cache;
  private final int threads;

  public Brain(String model, String cache, int threads) {
    this.model = model;
    this.cache = cache;
    this.threads = threads;
  }

  /** Loads the model. The vision part is loaded only when a picture is sent, to save memory. */
  public synchronized void wake(boolean pictures) {
    if (engine != null && (canSee || !pictures)) return;
    sleep();
    Backend cpu = new Backend.CPU(threads, null);
    Engine e =
        new Engine(
            new EngineConfig(
                model,
                cpu,
                pictures ? new Backend.CPU(threads, null) : null,
                null,
                4096,
                pictures ? 4 : null,
                cache));
    e.initialize();
    engine = e;
    canSee = pictures;
  }

  /** Words used in place of common emojis. */
  private static final String[][] FEELINGS = {
    {"laughing", "😂🤣😆😹😅😄😁"},
    {"smile", "😊🙂😀😃☺😌🤗😇"},
    {"love", "😍🥰😘💕💖💗💓💘💝💞🧡💛💚💙💜🖤😻"},
    {"sad", "😢😭😞😔🥺😩😫💔"},
    {"angry", "😡😠🤬😤"},
    {"eye roll", "🙄😒😑😐"},
    {"wink", "😉😏😜😝😛😋"},
    {"looking", "👀🧐🤔🤨"},
    {"shy", "🙈😳🫣"},
    {"ok", "👍👌🙏👏🙌🤝"},
    {"fire", "🔥💯"},
    {"shrug", "🤷"}
  };

  /** Replaces emojis with words. LiteRT-LM crashes on characters outside the Basic Multilingual Plane. */
  static String plain(String s) {
    StringBuilder o = new StringBuilder();
    String last = "";
    for (int i = 0, c; i < s.length(); i += Character.charCount(c)) {
      c = s.codePointAt(i);
      if (c < 0x10000 && !Character.isSurrogate((char) c)) {
        if (c != 0xFE0F && c != 0x200D) {
          o.appendCodePoint(c);
          if (c > ' ') last = "";
        }
        continue;
      }
      // Skin tone modifiers carry no meaning here.
      if (c >= 0x1F3FB && c <= 0x1F3FF) continue;
      String w = "(emoji)", x = new String(Character.toChars(c));
      if (Character.isLetter(c)) w = "";
      for (String[] f : FEELINGS) if (f[1].contains(x)) w = "(" + f[0] + ")";
      if (!w.equals(last)) o.append(w);
      last = w;
    }
    return o.toString();
  }

  /** Frees the model memory. */
  public synchronized void sleep() {
    if (engine != null) {
      engine.close();
      engine = null;
    }
  }

  /** Cancels the current answer. Safe to call from any thread. */
  public void stop() {
    stopped = true;
    Conversation c = talk;
    if (c != null)
      try {
        c.cancelProcess();
      } catch (Throwable t) {
      }
  }

  /** Sends a prompt and streams the answer. With a schema, the output is limited to matching JSON. */
  public synchronized void ask(String prompt, String schema, List<byte[]> pictures, Listener l) {
    stopped = false;
    try {
      wake(!pictures.isEmpty());
      if (stopped) {
        l.failed("stopped");
        return;
      }
      ConversationConfig cfg =
          new ConversationConfig(
              null,
              new ArrayList<>(),
              new ArrayList<>(),
              new SamplerConfig(40, 0.95, 0.9, new Random().nextInt(1 << 30)),
              false,
              null,
              new HashMap<>(),
              null,
              false,
              900,
              new ThinkingConfig(false),
              schema != null);
      try (Conversation c = engine.createConversation(cfg)) {
        talk = c;
        List<Content> parts = new ArrayList<>();
        for (byte[] p : pictures) parts.add(new Content.ImageBytes(p));
        parts.add(new Content.Text(plain(prompt)));
        StringBuilder all = new StringBuilder();
        Object end = new Object();
        AtomicBoolean over = new AtomicBoolean();
        Throwable[] bad = {null};
        c.sendMessageStream(
            Contents.Companion.of(parts),
            new MessageCallback() {
              public void onMessage(Message m) {
                for (Content x : m.getContents().getContents())
                  if (x instanceof Content.Text) all.append(((Content.Text) x).getText());
                l.text(all.toString());
              }

              public void onDone() {
                finish(null);
              }

              public void onError(Throwable t) {
                finish(t);
              }

              void finish(Throwable t) {
                synchronized (end) {
                  bad[0] = t;
                  over.set(true);
                  end.notifyAll();
                }
              }
            },
            new HashMap<>(),
            null,
            null,
            null,
            null,
            null,
            schema == null ? null : ResponseFormat.json(schema),
            null);
        synchronized (end) {
          while (!over.get()) end.wait();
        }
        talk = null;
        if (stopped) l.failed("stopped");
        else if (bad[0] != null) l.failed(String.valueOf(bad[0].getMessage()));
        else l.done(all.toString());
      }
    } catch (Throwable t) {
      talk = null;
      l.failed(stopped ? "stopped" : String.valueOf(t.getMessage() == null ? t : t.getMessage()));
    }
  }
}
