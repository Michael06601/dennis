// Copies index.html into the APK assets, with local fonts and local.js in place of the online fonts.
const fs = require('fs');

const fonts = `<style>
@font-face { font-family: Gabarito; src: url(Gabarito.woff2); font-weight: 500 800; }
@font-face { font-family: Figtree; src: url(Figtree.woff2); font-weight: 400 700; }
</style>
<script src="local.js"></script>`;

const html = fs
  .readFileSync('../index.html', 'utf8')
  .replace(/<link\s+rel="stylesheet"\s+href="https:\/\/fonts[^>]*>/, fonts);

if (!html.includes('local.js') || /https?:\/\//.test(html)) {
  throw new Error('index.html still loads something from the internet');
}

fs.writeFileSync('out/w/assets/index.html', html);
fs.copyFileSync('local.js', 'out/w/assets/local.js');
for (const f of fs.readdirSync('fonts').filter((f) => f.endsWith('.woff2'))) fs.copyFileSync('fonts/' + f, 'out/w/assets/' + f);
