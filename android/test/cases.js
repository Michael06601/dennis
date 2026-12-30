// Writes sample prompts to out/ for Try.java.
const fs = require('fs');
global.window = { DennisNative: { ready() {} } };
global.document = {
  getElementById() {
    return {};
  },
};
Object.defineProperty(global, 'navigator', { value: {}, configurable: true });
global.addEventListener = () => {};
eval(fs.readFileSync(__dirname + '/../local.js', 'utf8'));
const me = { about: 'Sales rep, likes Afrobeats and football, makes jokes', how: '', lang: 'Simple English' },
  C = {
    warm: {
      name: 'Tola',
      note: 'Nurse. Loves suya. Met at a wedding.',
      goal: 'Ask her out',
      feel: 'Playful',
      lang: 'English with a little Pidgin',
      msgs: [
        { t: 'So you just disappeared from the wedding 😂' },
        { me: 1, t: 'I had to. Your dancing was too much for me' },
        { t: 'Lol please. You were the one hiding beside the suya' },
      ],
    },
    cold: {
      name: 'Ada',
      note: '',
      goal: 'Keep it fun',
      feel: 'Funny',
      msgs: [
        { me: 1, t: 'Hey, how was your day?' },
        { t: 'Fine' },
        { me: 1, t: 'What did you do today?' },
        { t: 'Nothing much' },
        { me: 1, t: 'Did you eat?' },
        { t: 'Yes' },
      ],
    },
    no: {
      name: 'Bisi',
      note: '',
      goal: 'Ask her out',
      feel: 'Smooth',
      msgs: [
        { me: 1, t: 'So when are we going out?' },
        { t: 'I have told you I am not interested. Please stop asking me.' },
      ],
    },
    open: {
      name: 'Kemi',
      note: 'Same gym. Always wears an Arsenal shirt.',
      goal: 'Start talking',
      feel: 'Funny',
      msgs: [],
    },
  };
for (const k in C) {
  const c = C[k],
    d = __dirname + '/out/' + k;
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(
    d + '/prompt.txt',
    window.DENNIS.prompt({
      p: { ...c, res: null },
      me: { ...me, lang: c.lang || me.lang },
      goal: c.goal,
      feel: c.feel,
      pics: 0,
    }),
  );
  fs.writeFileSync(d + '/schema.json', window.DENNIS.schema());
}
console.log('cases ready');
