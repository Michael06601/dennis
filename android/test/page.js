// Tests the screen inside the APK with a simulated phone. Run after build.sh: node android/test/page.js
const fs = require('fs'),
  http = require('http'),
  path = require('path'),
  { spawn } = require('child_process');
const W = path.join(__dirname, '../out/w/assets');
const good = {
  she_said_no: false,
  under_18: false,
  why: 'She teases back.',
  interest: 75,
  verdict: 'Playful',
  step: 1,
  replies: [
    { type: 'Funny', text: 'One' },
    { type: 'Warm', text: 'Two' },
    { type: 'Bold', text: 'Three' },
  ],
  watch: 'w',
  next: 'n',
};
const mock = `<script>const LOG=[];window.onerror=m=>LOG.push('FAIL error '+m);window.addEventListener('unhandledrejection',e=>{LOG.push('FAIL promise '+(e.reason&&e.reason.stack||JSON.stringify(e.reason)));fetch('/log',{method:'POST',body:LOG.join('\\n')})});if(!location.hash)localStorage.clear();const CALLS=[];let ST={state:'',note:'',got:0,size:2481831936},ANSWER=${JSON.stringify(JSON.stringify(good))},HANG=0;
window.DennisNative={ready(){CALLS.push('ready');setTimeout(()=>dennisModel(JSON.stringify(ST)),20)},model:()=>JSON.stringify(ST),download:a=>CALLS.push('download '+a),pickModel:()=>CALLS.push('pick'),copy:t=>{window.COPIED=t},stop(){CALLS.push('stop');dennisReply(window.ID,'failed','stopped')},ask(id,p,s,pics){window.ID=id;window.P=p;window.SC=s?JSON.parse(s):null;if(pics!='[]')window.PICS=JSON.parse(pics);else if(!window.PICS)window.PICS=[];if(!s){setTimeout(()=>dennisReply(id,'done','LEFT: Statistics finished me 😂\\nRIGHT: Sorry\\nnoise\\nLEFT: I need ice cream'),120);return}if(HANG)return;setTimeout(()=>dennisReply(id,'text','{"a'),50);setTimeout(()=>ANSWER?dennisReply(id,'done',ANSWER):dennisReply(id,'failed','failed to allocate memory'),120)}}</script>`;
const drive = `<script>setTimeout(async()=>{const $=i=>document.getElementById(i),w=t=>new Promise(r=>setTimeout(r,t)),T=(n,c)=>LOG.push((c?'ok   ':'FAIL ')+n),R=()=>document.querySelectorAll('.reply').length,M=o=>dennisModel(JSON.stringify(Object.assign(ST,o)));
T('phone told page is ready',CALLS.includes('ready'));T('asks for the model first',!$('setup').hidden&&!$('setupBtns').hidden&&$('setupBar').hidden);$('dlWifi').click();T('wifi button',CALLS.includes('download false'));$('dlAny').click();T('mobile data warns first',!CALLS.includes('download true')&&/2.5 GB/.test($('dlAny').textContent));$('dlAny').click();T('mobile data on second tap',CALLS.includes('download true'));$('dlFile').click();T('file button',CALLS.includes('pick'));
[...$('people').children].at(-1).click();$('nName').value='Tola';$('nNote').value='Nurse';$('nSave').click();await w(30);$('msg').value='So you disappeared 😂';$('bHer').click();await w(30);$('go').click();await w(200);T('says model is missing: '+$('status').textContent,/not on this phone/.test($('status').textContent));
M({state:'loading',got:1.2e9});T('progress: '+$('setupTxt').textContent,/1\\.20 of 2\\.48/.test($('setupTxt').textContent)&&!$('setupBar').hidden&&$('setupBtns').hidden);if(location.hash=='#setup')return done();
M({state:'failed',note:'The download stopped.'});T('failure lets you retry',!$('setupBtns').hidden&&/stopped/.test($('setupTxt').textContent));M({state:'ready'});T('box goes away',$('setup').hidden);
$('go').click();await w(400);T('three replies',R()==3);T('gemma prompt has chat',/HER: So you disappeared/.test(P)&&/Nurse/.test(P)&&SC.required.includes('she_said_no')&&PICS.length==0);
document.querySelector('.reply button').click();await w(20);T('copy uses the phone',window.COPIED=='One');
$('msg').value='Please leave me alone';$('bHer').click();await w(30);$('go').click();await w(400);T('no means one kind message',R()==1&&/telling you no/.test($('out').textContent)&&/respect that/.test($('out').textContent));
$('msg').value='I’m 16';$('bHer').click();await w(30);$('go').click();await w(400);T('under 18 means none',R()==0&&/under 18/.test($('out').textContent));
ANSWER='';$('go').click();await w(400);T('memory problem in plain words',/ran out of memory/.test($('status').textContent));ANSWER='{"broken';$('go').click();await w(400);T('broken answer in plain words',/came out broken/.test($('status').textContent));
HANG=1;$('go').click();await w(1300);T('shows seconds: '+$('status').textContent,/Thinking/.test($('status').textContent));$('go').click();await w(100);T('stop reaches the phone',CALLS.includes('stop'));HANG=0;ANSWER=JSON.stringify(${JSON.stringify(good)});
dennisShared(JSON.stringify({text:'30/12/2026, 19:01 - Tola: Hey\\n30/12/2026, 19:02 - Me: Hi',pics:[]}));T('shared chat lands in the box',/Hey/.test($('msg').value));const c=document.createElement('canvas');c.width=1080;c.height=2400;c.getContext('2d').fillRect(0,0,9,9);dennisShared(JSON.stringify({text:'',pics:[c.toDataURL('image/png').split(',')[1]]}));await w(100);T('shared picture is added',$('shots').children.length==1);$('go').click();for(let i=0;i<40&&!PICS.length;i++)await w(100);await w(900);const th=[...$('thread').children].slice(-3).map(x=>x.textContent).join('|');T('read from picture: '+th,/Statistics finished me.*Sorry.*ice cream/.test(th)&&/HER: I need ice cream/.test(P));T('picture reaches gemma, '+(PICS[0]||'').length+' letters '+$('status').textContent,PICS.length==1);
$('bMe').click();$('mvOut').click();await w(30);const t=COPIED;T('copy all chats',t.startsWith('DENNIS1')&&/Tola/.test(t));$('mvIn').value=t;$('mvGo').click();T('same chats are not doubled: '+$('mvSay').textContent,/already/.test($('mvSay').textContent));$('mvIn').value='rubbish';$('mvGo').click();T('rubbish refused',/not a full copy/.test($('mvSay').textContent));
const n=$('thread').children.length;const t2=t.replace(/"id":"[^"]+"/,'"id":"other1"').replace('Tola','Ada');$('mvIn').value=t2;$('mvGo').click();T('chats come back: '+$('mvSay').textContent,/1 chat brought/.test($('mvSay').textContent)&&JSON.parse(localStorage.dennis1).people.some(p=>p.name=='Ada'&&p.msgs.length==n)&&JSON.parse(localStorage.dennis1).people.some(p=>p.name=='Tola'));
T('fits the phone',document.documentElement.scrollWidth<=innerWidth);done();function done(){scrollTo(0,0);fetch('/log',{method:'POST',body:location.hash+'\\n'+LOG.join('\\n')})}},700)</script>`;
const page = fs
    .readFileSync(W + '/index.html', 'utf8')
    .replace(/<head>/, '<head>' + mock)
    .replace('</body>', drive + '</body>'),
  bad = [];
let c;
http
  .createServer((q, r) => {
    if (q.method == 'POST') {
      let b = '';
      q.on('data', (d) => (b += d)).on('end', () => {
        console.log(b);
        r.end();
        if (b[0] != '#') setTimeout(() => c.kill(), 200);
      });
      return;
    }
    const p = q.url.slice(1).split('?')[0];
    if (p == 'all')
      return (
        r.setHeader('content-type', 'text/html'),
        r.end(
          '<body style="margin:0;display:flex;gap:14px;background:#888">' +
            ['app', 'app#setup']
              .map((u) => `<iframe src="/${u}" style="width:393px;height:860px;border:0"></iframe>`)
              .join(''),
        )
      );
    if (p == 'app') return (r.setHeader('content-type', 'text/html'), r.end(page));
    if (!/^[\w.]+$/.test(p) || !fs.existsSync(W + '/' + p)) return (bad.push(p), r.writeHead(404).end());
    r.setHeader('content-type', p.endsWith('.js') ? 'text/javascript' : 'font/woff2');
    r.end(fs.readFileSync(W + '/' + p));
  })
  .listen(8996, () => {
    c = spawn(
      process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      [
        '--headless=new',
        '--user-data-dir=' + path.join(__dirname, 'out/prof'),
        '--window-size=800,860',
        '--remote-debugging-port=0',
        'http://127.0.0.1:8996/all',
      ],
      { stdio: 'ignore' },
    );
    c.on('exit', () => {
      console.log('missing files:', bad.filter((x) => x != 'favicon.ico').join() || 'none');
      process.exit();
    });
    setTimeout(() => process.exit(1), 50000);
  });
