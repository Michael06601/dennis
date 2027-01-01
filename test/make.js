// Tests the web version in headless Chrome with a mocked API. Run: node test/make.js
const fs = require('fs');
const h = fs.readFileSync('index.html', 'utf8');
const mock = `<script>localStorage.clear();window.LOG=[];window.onerror=(m)=>LOG.push('ERR '+m);const DB={};const snap=(id)=>({id,exists:!!DB[id],data:()=>DB[id]});
const sm=async(x)=>({text:'',truncated:false});sm.json=async(p,o)=>{window.PROMPT=p;window.IMGS=(o.images||[]).length;o.onText?.({text:'{',delta:'{'});await new Promise(r=>setTimeout(r,200));return {seen:[],interest:62,verdict:'Warm, but testing you',why:'She asks questions back <b>and</b> replies the same day.',step:4,stop:'',replies:[{type:'Playful',text:'Busy doing what? Missing me is not a job oh',why:'Light tease.'},{type:'Real',text:'No wahala. Rest well tonight, then tell me about it over suya on Friday, 6pm?',why:'Kind, with a clear plan.'},{type:'Curious',text:'What kind of busy? The good one or the one that needs small chops?',why:'Easy to answer.'}],watch:'Do not ask why she replied late.',next:'If she says yes, send the place and stop texting for the day.'}};sm.limits=async()=>({images:{maxCount:4,mediaTypes:[]}});
window.claude={use:async n=>n=='sample'?sm:n=='user'?{id:async()=>'u1'}:n=='db'?{collection:()=>({get:async()=>({docs:Object.keys(DB).map(snap),metadata:{fromCache:false}})}),doc:p=>({set:async v=>{DB[p.split('/').pop()]=v},delete:async()=>{delete DB[p.split('/').pop()]}})}:null}</script>`;
const drive = `<script>setTimeout(async()=>{const $=i=>document.getElementById(i),w=t=>new Promise(r=>setTimeout(r,t)),T=(n,c)=>LOG.push((c?'ok   ':'FAIL ')+n);
T('example shown',!$('demo').hidden&&document.querySelectorAll('.reply').length==3);
[...$('people').children].at(-1).click();$('nName').value='Tola';$('nNote').value='Nurse. Loves suya.';$('nSave').click();await w(50);T('tip shown for empty chat',!$('tip').hidden);{const dt=new DataTransfer();for(let i=0;i<6;i++)dt.items.add(new File(['x'],i+'.png',{type:'image/png'}));$('shot').files=dt.files;$('shot').dispatchEvent(new Event('change'));T('keeps 4 of 6 pictures',$('shots').children.length==4&&/left out/.test($('status').textContent));$('goals').children[0].click();$('go').click();await w(400);T('opener: 4 pictures sent, status rule in prompt',IMGS==4&&/status, post or profile/.test(PROMPT));T('no meter before she writes',document.querySelector('#out .heat').hidden&&!document.querySelector('#out .verdict b'));T('pictures cleared',!$('shots').children.length)}T('chat made and stored',!!Object.values(DB).find(x=>x.name=='Tola'));
$('msg').value='[30/12, 7:01 pm] Tola: Hey you\\n[30/12, 7:03 pm] Me: Hey. How was work?\\n[30/12, 7:40 pm] Tola: Long day\\nSo busy';$('bHer').click();await w(50);
const b=[...document.querySelectorAll('#thread .b')].map(x=>(x.className.includes('me')?'me:':'her:')+x.textContent);T('whatsapp paste '+JSON.stringify(b),b.length==3&&b[1].startsWith('me:')&&b[2].includes('So busy'));
$('goals').children[3].click();$('vibes').children[3].click();$('go').click();T('stop button',$('go').textContent=='Stop');await w(500);
T('meter back once she writes',!document.querySelector('#out .heat').hidden&&!!document.querySelector('#out .verdict b'));T('replies',document.querySelectorAll('.reply').length==3);T('no markup from the AI',!document.querySelector('#out p b')||!/^and$/.test([...document.querySelectorAll('#out b')].map(x=>x.textContent).join()));T('prompt has notes, goal, chat',/Loves suya/.test(PROMPT)&&/Ask her out/.test(PROMPT)&&/HER: Long day/.test(PROMPT));
T('fits the phone '+document.documentElement.scrollWidth+'/'+innerWidth,document.documentElement.scrollWidth<=innerWidth);
$('thread').children[0].click();T('remove',$('thread').children.length==2);$('status').querySelector('button').click();T('undo',$('thread').children.length==3);
if(location.hash=='#sent'){[...document.querySelectorAll('.reply button')][1].click();await w(50);T('sent goes in chat',$('thread').lastChild.textContent.includes('Missing me'))}
if(location.hash!='#top')$('out').scrollIntoView();else scrollTo(0,0);fetch('/log',{method:'POST',body:LOG.join('\\n')})},900)</script>`;
fs.writeFileSync('test/app.html', h.replace('<head>', '<head>' + mock).replace('</body>', drive + '</body>'));
fs.writeFileSync('test/demo.html', h);
const f = (u, t) =>
  `<iframe src="${u}" style="width:393px;height:860px;border:0" ${t ? 'data-t' : ''}></iframe>`;
fs.writeFileSync(
  'test/all.html',
  `<body style="margin:0;display:flex;gap:14px;background:#888">${f('demo.html')}${f('app.html#top')}${f('app.html#out')}`,
);
const http = require('http'),
  { spawnSync, spawn } = require('child_process');
http
  .createServer((q, r) => {
    if (q.method == 'POST') {
      let b = '';
      q.on('data', (d) => (b += d)).on('end', () => {
        console.log('--\n' + b);
        r.end();
      });
    } else {
      const p = 'test/' + q.url.split('?')[0].slice(1);
      if (!fs.existsSync(p)) return r.writeHead(404).end();
      r.setHeader('content-type', 'text/html');
      r.end(fs.readFileSync(p));
    }
  })
  .listen(8995, () => {
    const c = spawn(
      process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
      [
        '--headless=new',
        '--user-data-dir=' + process.cwd() + '/test/prof',
        '--window-size=1210,860',
        '--virtual-time-budget=9000',
        '--screenshot=' + process.cwd() + '/test/shot.png',
        'http://127.0.0.1:8995/all.html',
      ],
      { stdio: 'ignore' },
    );
    c.on('exit', () => setTimeout(() => process.exit(), 300));
    setTimeout(() => process.exit(1), 45000);
  });
