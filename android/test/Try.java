import app.dennis.Brain;
import java.nio.file.*;
import java.util.*;

/** Runs Brain on a computer with the real model. Args: model file, cache folder, then case folders. */
public class Try {
  public static void main(String[] a) throws Exception {
    Brain b = new Brain(a[0], a[1], 4);
    Files.createDirectories(Paths.get(a[1]));
    for (int i = 2; i < a.length; i++) {
      String d = a[i];
      String p = Files.readString(Paths.get(d, "prompt.txt")),
          s = Files.readString(Paths.get(d, "schema.json"));
      List<byte[]> pics = new ArrayList<>();
      if (Files.exists(Paths.get(d, "pic.jpg")))
        pics.add(Files.readAllBytes(Paths.get(d, "pic.jpg")));
      long t = System.nanoTime();
      long[] first = {0};
      String[] out = {""};
      b.ask(
          p,
          s.isBlank() ? null : s,
          pics,
          new Brain.Listener() {
            public void text(String x) {
              if (first[0] == 0) first[0] = System.nanoTime();
            }

            public void done(String x) {
              out[0] = x;
            }

            public void failed(String w) {
              out[0] = "FAILED " + w;
            }
          });
      System.out.printf(
          "== %s  first word %.0fs  all %.0fs%n%s%n",
          d, (first[0] - t) / 1e9, (System.nanoTime() - t) / 1e9, out[0]);
    }
    b.sleep();
    System.exit(0);
  }
}
