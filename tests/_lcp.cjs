const { chromium } = require('@playwright/test');
(async () => {
  const b = await chromium.launch();
  const names = { 8767: 'google     ', 8766: 'self+2pre  ', 8768: 'self nopre ', 8769: 'self+sans  ' };
  for (const url of ['/key-prop-identity/', '/library/', '/']) for (const port of [8767, 8766, 8768, 8769]) {
    const lcp = [];
    for (let run = 0; run < 5; run++) {
      const ctx = await b.newContext({ viewport: { width: 412, height: 823 }, deviceScaleFactor: 2 });
      const p = await ctx.newPage();
      await p.addInitScript(() => { window.__l = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__l = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); });
      const cdp = await ctx.newCDPSession(p);
      await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await p.goto(`http://127.0.0.1:${port}${url}`, { waitUntil: 'load' }); await p.waitForTimeout(2500);
      lcp.push(await p.evaluate(() => window.__l)); await ctx.close();
    }
    lcp.sort((x, y) => x - y);
    console.log(url.padEnd(20), names[port], 'LCP median', Math.round(lcp[2]), 'ms (min', Math.round(lcp[0]) + ', max', Math.round(lcp[4]) + ')');
  }
  await b.close();
})();
