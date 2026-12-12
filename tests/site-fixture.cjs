const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs/promises');
const { execFileSync } = require('node:child_process');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

async function startSite() {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'yixiang-test-'));
  for (const version of ['previous', 'site']) {
    const dest = path.join(temp, version);
    const zip = path.resolve(__dirname, '../release/yixiang-' + version + '.zip');
    execFileSync('python3', ['-m', 'zipfile', '-e', zip, dest]);
  }
  const config = { version: 'site', revision: 'test-A', fail: false };
  const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json',
    webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp' };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith('/study/')) { res.writeHead(404).end(); return; }
    const file = url.pathname.slice(7) || 'index.html';
    if (config.fail && file === 'data/hexagrams.json') { res.writeHead(503).end(); return; }
    try {
      let body = await fs.readFile(path.join(temp, config.version, file));
      if (file === 'sw.js') body = body.toString().replace(/(const version = prefix \+ ')[^']+/, '$1' + config.revision);
      if (file === 'index.html') body = body.toString().replace('<head>', '<head><meta name="test-release" content="' + config.version + '">');
      res.writeHead(200, {'content-type': mime[file.split('.').pop()], 'cache-control': 'no-store'});
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  const browser = await chromium.launch(process.env.CHROME_BIN
    ? { executablePath: process.env.CHROME_BIN } : {channel: 'chrome'});
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const ctx = await browser.newContext({reducedMotion: 'reduce', acceptDownloads: true});
  const root = 'http://127.0.0.1:' + server.address().port + '/study/';
  async function close() {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
    await fs.rm(temp, {recursive: true, force: true});
  }
  return {ctx, config, root, close, browser};
}
module.exports = { startSite };
