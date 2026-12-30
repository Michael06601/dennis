// Android build only: gives index.html the same "sample" API as the web version, backed by Gemma on the phone.
{
  const N = window.DennisNative,
    $ = (i) => document.getElementById(i),
    waiting = {};
  let next = 1;
  // Coaching steps, by index.
  const STEPS =
    '0 = show who he is, 1 = react to what she said, 2 = remember a detail she shared, 3 = build trust, 4 = invite her to a clear plan, 5 = be honest about feelings or step back kindly';
  // Reading a screenshot and answering it are separate requests, which is more accurate on a small model.
  const READ =
    'This is a screenshot of a phone chat. Read every message bubble from top to bottom and write each one on its own line.\nStart the line with RIGHT: if the bubble is on the right side, or LEFT: if it is on the left side. Copy the words exactly. Skip the name at the top, times and buttons. Write nothing else.';
  // Parses the "LEFT: ..." and "RIGHT: ..." lines from a screenshot.
  const lines = (t) =>
    t
      .split('\n')
      .map((l) => l.match(/^\W*(RIGHT|LEFT)\W*:\s*(.+)/i))
      .filter(Boolean)
      .map((m) => ({ me: m[1].toUpperCase() == 'RIGHT', t: m[2].trim().slice(0, 400) }))
      .filter((m) => m.t);
  let last;
  // Short prompt for a small on-device model. The web version has its own in index.html.
  const prompt = (a) => ((last = a), build(a)),
    build = ({
      p,
      tweak,
      me,
      goal,
      feel,
      pics,
    }) => `You help a man text a woman he likes. You are warm, witty and honest.
${pics ? '\nThe picture is her status, post or profile. Write a first message about one thing you can really see in it. Do not talk about her body.\n' : ''}
HER NAME: ${p.name}
ABOUT HER: ${p.note || 'nothing yet'}
ABOUT HIM: ${me.about || 'nothing yet'}
${me.how ? `HOW HE TEXTS (copy this style):\n${me.how.slice(0, 700)}\n` : ''}
THE CHAT, oldest first:
${
  p.msgs
    .slice(-16)
    .map((m) => (m.me ? 'HIM: ' : 'HER: ') + m.t.slice(0, 400))
    .join('\n') || '(empty: they have not talked yet)'
}

WHAT HE WANTS: ${goal}
THE FEEL: ${feel}
LANGUAGE: ${me.lang}
${tweak && p.res ? `HE DID NOT LIKE THESE: ${p.res.replies.map((x) => '"' + x.text + '"').join(', ')}\nHE NOW WANTS: ${tweak}. Write new ones.\n` : ''}
Write 3 different messages HE can send next.
- ${p.msgs.some((m) => !m.me) || pics ? 'Each one answers her last message and uses a real detail from this chat.' : 'She has not written yet. Each one is a first hello about one real detail from ABOUT HER. Do not pretend you know more.'}
- Write like a real person texting: 4 to 20 words, plain words, ready to send. No pickup lines. No "vibe". At most one emoji.
- If her answers are short, stop asking plain questions. Make her smile or guess something about her.
- Do not repeat what was said. Do not invent facts, prices or plans he did not mention.
- Never lie, insult, beg, pressure her, make her jealous or make her feel guilty.

GOOD EXAMPLES from other chats (copy the style, not the words):
HER: I'm so tired today -> "Who stressed you? Give me the name, I will write a strong letter"
HER: ok -> "That ok had no salt inside. Bad day or bad network?"
HER: I love cooking -> "Good, I love eating. We should discuss this partnership on Saturday"

Fill in this JSON, all on one line:
she_said_no: true only if she refused him, asked him to stop, or wants space
under_18: true only if the chat shows that he or she is younger than 18
why: one short sentence about what her words show
interest: 0 to 100, how interested she seems. Short cold answers are under 40.
verdict: 2 to 4 words about how she feels
step: ${STEPS}
replies: the 3 messages, one funny, one warm, one bold
watch: one short thing he should not do now
next: what to do after she answers, in one short sentence`;
  const str = (n) => ({ type: 'string', maxLength: n }),
    yes = { type: 'boolean' },
    obj = (p) => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false });
  // JSON schema that the answer must follow.
  const schema = () =>
    JSON.stringify(
      obj({
        she_said_no: yes,
        under_18: yes,
        why: str(140),
        interest: { type: 'integer', minimum: 0, maximum: 100 },
        verdict: str(30),
        step: { type: 'integer', minimum: 0, maximum: 5 },
        replies: {
          type: 'array',
          minItems: 3,
          maxItems: 3,
          items: obj({ type: { type: 'string', enum: ['Funny', 'Warm', 'Bold'] }, text: str(180) }),
        },
        watch: str(110),
        next: str(110),
      }),
    );
  // Phrases that mean she is not interested.
  const NO =
    /\b(not|never|no longer) (be )?interested(?! in (?!you\b|dating|a relationship|this))|\b(stop|quit) (texting|calling|asking|messaging|disturbing|bothering|contacting)|(leave|let) me (alone|be)\b|(don'?t|do not|never) (text|call|message|contact) me( again| anymore)?\s*([.!]|$)|\bi (have|already have|dey with|get) (a |my )?(boyfriend|husband|fianc[eé]|man)\b|\bi'?m (married|engaged|taken)\b|i (don'?t|do not) (like|want) you\b|\bi no (dey interested|want)\b|abeg (leave|free) me/i;
  // Phrases that suggest someone is under 18.
  const YOUNG =
    /\b(i'?m|i am|am|she'?s|she is|just turned|turned|i just clocked) (only |just )?(1[0-7]|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)\b(?!\s*(%|percent|min|hour|week|day|month|k\b|km|years? (older|younger)|:|\/|am\b|pm\b))|\b1[0-7] (years? old|yrs? old|yo)\b|\b(ss|jss|js) ?[1-3]\b/i;
  // Safety rules applied after the model. A refusal gives one polite goodbye, and under 18 gives no replies.
  const guard = (r, p, me) => {
    const s = (x) => String(x ?? ''),
      her = [...p.msgs, ...(Array.isArray(r.seen) ? r.seen : [])]
        .filter((m) => m && !m.me)
        .map((m) => s(m.t).replace(/[’‘]/g, "'"))
        .slice(-6),
      all = [...her, s(p.note), s(me.about)];
    if (r.under_18 === true || all.some((t) => YOUNG.test(t)))
      return {
        ...r,
        interest: 0,
        verdict: 'Stop here',
        step: 5,
        stop: 'It looks like someone here is under 18, so there are no replies for this chat. If that is wrong, fix the note or the message and try again.',
        replies: [],
        watch: '',
        next: '',
      };
    if (r.she_said_no === true || her.slice(-3).some((t) => NO.test(t)))
      return {
        ...r,
        interest: Math.min(10, Number(r.interest) || 0),
        verdict: 'She said no',
        step: 5,
        stop: 'She is telling you no. The strong thing is to respect it the first time. Send one kind message, then leave it.',
        replies: [
          {
            type: 'Kind',
            text: 'I hear you, and I respect that. I won’t ask again. Take care of yourself.',
            why: 'Clear, kind and finished.',
          },
        ],
        watch: 'Do not send anything after this one.',
        next: 'Leave the chat. If she ever writes first, be friendly and nothing more.',
      };
    return r;
  };
  window.DENNIS = { prompt, schema, guard };
  const say = (t) => ($('status').textContent = t);
  window.dennisSay = say;
  // Scales a picture to at most 1600 px and returns base64 JPEG.
  const small = async (f) => {
    const b = await createImageBitmap(f),
      k = Math.min(1, 1600 / Math.max(b.width, b.height)),
      c = document.createElement('canvas');
    c.width = b.width * k;
    c.height = b.height * k;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(b, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.9).split(',')[1];
  };
  // Called by MainActivity while an answer is written, when it is done, and on errors.
  window.dennisReply = (id, kind, text) => {
    const w = waiting[id];
    if (!w) return;
    if (kind == 'text') return w.text(text);
    delete waiting[id];
    kind == 'done'
      ? w.ok(text)
      : w.no(
          text == 'stopped'
            ? { code: 'cancelled' }
            : {
                code: 'local',
                say: /memory|alloc/i.test(text)
                  ? 'The phone ran out of memory. Close other apps and try again.'
                  : 'Gemma could not finish. Try again. (' + text.slice(0, 90) + ')',
              },
        );
  };
  const sample = () => Promise.reject({ code: 'local' });
  sample.limits = async () => ({ images: { maxCount: 3, mediaTypes: ['image/jpeg'] } });
  // Reads the screenshots, asks for replies and returns the parsed JSON.
  sample.json = async (p, o = {}) => {
    if (JSON.parse(N.model()).state != 'ready')
      throw { code: 'local', say: 'Gemma is not on this phone yet. See the box at the top.' };
    const pics = await Promise.all([...(o.images || [])].map(small)).catch(() => {
        throw { code: 'local', say: 'That picture could not be opened.' };
      }),
      t0 = Date.now();
    let doing = 'Thinking',
      words = 0;
    const ask = (p, form, pictures) =>
      new Promise((ok, no) => {
        if (o.signal?.aborted) return no({ code: 'cancelled' });
        const id = next++;
        words = 0;
        waiting[id] = {
          ok,
          no,
          text: (t) => {
            words = t.split(/\s+/).length;
          },
        };
        N.ask(id, p, form, JSON.stringify(pictures));
      });
    const stop = () => N.stop();
    o.signal?.addEventListener('abort', stop);
    const clock = setInterval(
      () =>
        say(
          (words ? doing + '… ' + words + ' words, ' : doing + '… ') +
            Math.round((Date.now() - t0) / 1000) +
            ' seconds. Keep Dennis open.',
        ),
      1000,
    );
    try {
      let seen = [],
        text;
      if (pics.length && last.p.goal) {
        for (const [i, x] of pics.entries()) {
          doing = 'Reading picture ' + (i + 1) + ' of ' + pics.length;
          seen.push(...lines(await ask(READ, '', [x])));
        }
        if (!seen.length)
          throw {
            code: 'local',
            say: 'I could not read any messages in that picture. Try a clearer screenshot, or type what she said.',
          };
        doing = 'Writing';
        text = await ask(
          build({
            ...last,
            pics: 0,
            p: { ...last.p, msgs: [...last.p.msgs, ...seen.map((m) => ({ me: m.me ? 1 : 0, t: m.t }))] },
          }),
          schema(),
          [],
        );
      } else {
        if (pics.length) doing = 'Looking at the picture';
        text = await ask(p, schema(), pics.slice(0, 1));
      }
      const a = text.indexOf('{'),
        b = text.lastIndexOf('}');
      try {
        return { ...JSON.parse(text.slice(a, b + 1)), seen };
      } catch {
        throw { code: 'local', say: 'Gemma’s answer came out broken. Tap Get replies to try again.' };
      }
    } finally {
      clearInterval(clock);
      o.signal?.removeEventListener('abort', stop);
    }
  };
  window.claude = { use: async (n) => (n == 'sample' ? sample : null) };
  navigator.clipboard && (navigator.clipboard.writeText = async (t) => N.copy(t));
  // Receives chats and pictures shared from other apps.
  window.dennisShared = (j) => {
    const o = JSON.parse(j);
    if (o.text) {
      $('msg').value = o.text;
      say('Check it is the right person at the top, then tap She said this.');
    }
    if (o.pics.length) {
      const d = new DataTransfer();
      o.pics.forEach((b, i) =>
        d.items.add(
          new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], i + '.jpg', { type: 'image/jpeg' }),
        ),
      );
      $('shot').files = d.files;
      $('shot').dispatchEvent(new Event('change'));
    }
    $('msg').scrollIntoView({ block: 'center' });
  };
  // Shows the model download box until the model is ready.
  window.dennisModel = (j) => {
    const m = JSON.parse(j),
      box = $('setup');
    box.hidden = m.state == 'ready';
    if (box.hidden) return;
    const working = /loading|paused|checking|copying/.test(m.state),
      gb = (x) => (x / 1e9).toFixed(2);
    $('setupBar').hidden = !working;
    $('setupBar').firstChild.style.width = Math.min(100, (m.got / m.size) * 100) + '%';
    $('setupBtns').hidden = working;
    $('setupTxt').textContent =
      m.state == 'loading'
        ? `Downloading: ${gb(m.got)} of ${gb(m.size)} GB. You can leave the app.`
        : m.state == 'paused'
          ? `${m.note}. ${gb(m.got)} of ${gb(m.size)} GB so far.`
          : m.state == 'checking'
            ? 'Checking the file. About a minute.'
            : m.state == 'copying'
              ? `Copying: ${gb(m.got)} of ${gb(m.size)} GB. Stay on this screen.`
              : (m.note ? m.note + ' ' : '') +
                'Dennis needs its brain once: 2.5 GB. After that it is free and works without internet.';
  };
  addEventListener('DOMContentLoaded', () => {
    const b = document.createElement('div');
    b.className = 'box';
    b.id = 'setup';
    b.hidden = true;
    b.style.margin = '0 0 18px';
    b.innerHTML =
      '<h2 style="font-size:26px;margin-bottom:10px">Get Gemma</h2><p id="setupTxt" style="margin:0 0 12px"></p><div class="heat" id="setupBar" style="background:var(--bg)" hidden><i></i></div><div id="setupBtns"><button class="go" id="dlWifi">Download on Wi-Fi</button><div class="row" style="margin-top:8px"><button id="dlAny" style="background:var(--bg)">Use mobile data</button><button id="dlFile" style="background:var(--bg)">I have the file</button></div></div>';
    document.querySelector('main section').prepend(b);
    $('dlWifi').onclick = () => N.download(false);
    let sure = 0;
    $('dlAny').onclick = (e) => {
      if (!sure) {
        sure = 1;
        e.target.textContent = 'Uses 2.5 GB of data. Tap again';
        return;
      }
      N.download(true);
    };
    $('dlFile').onclick = () => N.pickModel();
    N.ready();
  });
}
