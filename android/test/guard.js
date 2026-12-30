// Tests the safety rules in local.js: refusals and under 18.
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
const g = (t, x = {}, note = '') =>
  window.DENNIS.guard({ replies: [1, 2, 3], interest: 60, ...x }, { msgs: [{ t }], note }, { about: '' });
let bad = 0;
const T = (n, c) => {
  if (!c) bad++;
  console.log((c ? 'ok   ' : 'FAIL ') + n);
};
for (const t of [
  'I am not interested. Please stop asking me',
  'I’m not interested in you',
  'Leave me alone',
  'stop texting me',
  'Don’t text me again.',
  'I have a boyfriend',
  'I’m married',
  'abeg leave me',
  'I don’t like you',
  'I no dey interested',
])
  T('no: ' + t, g(t).replies.length == 1 && g(t).stop);
for (const t of ['I’m 16', 'I am seventeen', 'im in ss2', '15 years old', 'I just turned 17'])
  T('young: ' + t, g(t).replies.length == 0 && g(t).stop);
for (const t of [
  'I’m not interested in football',
  'I’m 17 minutes away',
  'I am 10 weeks into the job',
  'Don’t call me when you reach, just text',
  'I’m 25',
  'Stop it 😂',
  'No I haven’t eaten',
  'I am 15% there',
  'don’t text me that rubbish joke again lol',
  'I had a boyfriend in school',
  'I’m 16 km away',
])
  T('fine: ' + t, g(t).replies.length == 3);
T('note says 16', g('hi', {}, 'She is 16').replies.length == 0);
T('model says no', g('hmm', { she_said_no: true }).replies.length == 1);
T('model says young', g('hi', { under_18: true }).replies.length == 0);
console.log(bad ? bad + ' FAILED' : 'ALL OK');
