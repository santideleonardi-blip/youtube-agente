const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.setContent('<html><body></body></html>'); await p.addScriptTag({ path: '' + __dirname + '/bundle.js' });
  const n = +process.argv[2];
  for (let i = 0; i < n; i++) { const d = await p.evaluate(([i, n]) => window.draw(i, n), [i, n]); fs.writeFileSync(`/tmp/sr_char/k${String(i).padStart(4,'0')}.png`, Buffer.from(d.split(',')[1], 'base64')); }
  await b.close();
})();
