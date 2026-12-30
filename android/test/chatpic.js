// Renders a sample chat screenshot for testing picture reading.
const fs = require('fs'),
  { spawnSync } = require('child_process'),
  d = __dirname + '/out/pic';
fs.mkdirSync(d, { recursive: true });
const b = (me, t) =>
  `<div style="align-self:${me ? 'flex-end' : 'flex-start'};background:${me ? '#d9fdd3' : '#fff'};border-radius:14px;padding:10px 14px;max-width:75%">${t}</div>`;
fs.writeFileSync(
  d + '/p.html',
  '<meta charset=utf8><body style="margin:0;font:19px sans-serif;background:#efeae2;height:850px;display:flex;flex-direction:column"><div style="background:#008069;color:#fff;padding:20px;font-size:22px">Zainab</div><div style="display:flex;flex-direction:column;gap:12px;padding:18px">' +
    b(1, 'How was the exam?') +
    b(0, 'Omo I finished it but the last question finished me too') +
    b(1, 'Lol sorry. Which one?') +
    b(0, 'Statistics. I need ice cream and prayers') +
    '</div>',
);
spawnSync(process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new',
  '--user-data-dir=' + d + '/prof',
  '--window-size=500,850',
  '--force-device-scale-factor=1.6',
  '--screenshot=' + d + '/pic.png',
  'file:///' + (d + '/p.html').replace(/\\/g, '/'),
]);
global.window = { DennisNative: { ready() {} } };
global.document = {
  getElementById() {
    return {};
  },
};
Object.defineProperty(global, 'navigator', { value: {}, configurable: true });
global.addEventListener = () => {};
eval(fs.readFileSync(__dirname + '/../local.js', 'utf8'));
fs.writeFileSync(
  d + '/prompt.txt',
  window.DENNIS.prompt({
    p: { name: 'Zainab', note: '', msgs: [], res: null, goal: 3 },
    me: { about: 'Sales rep, likes football', how: '', lang: 'Simple English' },
    goal: 'Ask her out',
    feel: 'Playful',
    pics: 0,
  }),
);
fs.writeFileSync(d + '/schema.json', window.DENNIS.schema());
