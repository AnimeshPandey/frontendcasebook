import { test, expect } from '@playwright/test';

type FeedItem = { url: string; tags?: string[] };

test('post tables read at 375 px: no word split, no page scroll, scrolling tables focusable', async ({ page, request }) => {
  const feed = await (await request.get('/feed.json')).json();
  const posts = (feed.items as FeedItem[]).filter((i) => i.tags?.includes('Writing')).map((i) => new URL(i.url).pathname);
  await page.setViewportSize({ width: 375, height: 812 });
  let tables = 0;
  for (const path of posts) {
    await page.goto(path);
    const r = await page.evaluate(() => {
      const split: string[] = [];
      for (const cell of document.querySelectorAll('.article__body :is(th, td)')) {
        const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
          for (const m of n.data.matchAll(/[^\s\-–—/]+/g)) {
            const range = document.createRange();
            range.setStart(n, m.index!);
            range.setEnd(n, m.index! + m[0].length);
            const lines = new Set([...range.getClientRects()].filter((b) => b.width > 0).map((b) => Math.round(b.top)));
            if (lines.size > 1) split.push(m[0]);
          }
        }
      }
      const unfocusable = [...document.querySelectorAll<HTMLElement>('.article__body table')]
        .filter((t) => t.scrollWidth > t.clientWidth + 1 && t.tabIndex < 0).length;
      return {
        split,
        unfocusable,
        tables: document.querySelectorAll('.article__body table').length,
        pageWide: document.documentElement.scrollWidth > innerWidth,
      };
    });
    tables += r.tables;
    expect.soft(r.split, `${path}: words split inside a table cell`).toEqual([]);
    expect.soft(r.unfocusable, `${path}: tables that scroll but can't be focused`).toBe(0);
    expect.soft(r.pageWide, `${path}: page scrolls sideways`).toBe(false);
  }
  test.skip(tables === 0, 'no post has a table');
});
