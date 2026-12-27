import { test, expect } from '@playwright/test';

type FeedItem = { url: string; title: string; tags?: string[] };

async function writingPosts(request: import('@playwright/test').APIRequestContext) {
  const res = await request.get('/feed.json');
  expect(res.ok()).toBeTruthy();
  const feed = await res.json();
  expect(feed.version).toBe('https://jsonfeed.org/version/1.1');
  return (feed.items as FeedItem[]).filter((i) => i.tags?.includes('Writing'));
}

test.describe('Casebook writing', () => {
  test('feed.json lists every live case plus the posts', async ({ request }) => {
    const res = await request.get('/feed.json');
    const feed = await res.json();
    const sitemap = await (await request.get('/sitemap.xml')).text();
    for (const item of feed.items as FeedItem[]) {
      expect(sitemap).toContain(`<loc>${item.url}</loc>`);
    }
  });

  test('writing index matches the posts, and is open to search even while empty', async ({ page, request }) => {
    const posts = await writingPosts(request);
    await page.goto('/writing/');
    await expect(page.getByRole('heading', { level: 1, name: 'Writing' })).toBeVisible();
    const nav = page.getByRole('navigation', { name: 'Casebook navigation' });
    await expect(nav.getByRole('link', { name: /^Library/, includeHidden: true })).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /^index/);
    expect(await (await request.get('/sitemap.xml')).text()).toContain('/writing/</loc>');
    if (posts.length === 0) {
      await expect(page.locator('.writing-index__empty')).toContainText('first write-up');
      await expect(nav.getByRole('link', { name: /^Writing/, includeHidden: true })).toHaveCount(0);
    } else {
      await expect(page.locator('.writing-list__item')).toHaveCount(posts.length);
      await expect(nav.getByRole('link', { name: /^Writing/, includeHidden: true })).toHaveAttribute('aria-current', 'page');
    }
  });

  test('home shows Latest writing only when posts exist, and says what a case is', async ({ page, request }) => {
    const posts = await writingPosts(request);
    await page.goto('/');
    await expect(page.locator('h1')).toContainText('Break a real frontend bug');
    const strip = page.getByRole('region', { name: 'Latest writing' });
    await expect(strip).toHaveCount(posts.length ? 1 : 0);
    if (posts.length) await expect(strip.getByRole('listitem')).toHaveCount(Math.min(posts.length, 3));
  });

  test('each post has its heading, BlogPosting data and working contents links', async ({ page, request }) => {
    const posts = await writingPosts(request);
    test.skip(posts.length === 0, 'no posts yet');
    for (const post of posts) {
      await page.goto(new URL(post.url).pathname);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(post.title);
      const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
      expect(ld.join('')).toContain('"@type":"BlogPosting"');
      for (const href of await page.locator('.article__toc a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))) {
        await expect(page.locator(href!)).toHaveCount(1);
      }
    }
  });

  test('post tables keep short words whole and stay inside the column on small phones', async ({ page, request }) => {
    const posts = await writingPosts(request);
    test.skip(posts.length === 0, 'no posts yet');
    const all: string[] = [];
    for (const [width, post] of [320, 375].flatMap((w) => posts.map((p) => [w, p] as const))) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto(new URL(post.url).pathname);
      const found = await page.locator('.article__body').evaluate((body) => {
        const out: string[] = [];
        const right = body.getBoundingClientRect().right;
        for (const table of body.querySelectorAll('table')) {
          const past = table.getBoundingClientRect().right - right;
          if (past > 1) out.push(`a table runs ${Math.round(past)} px past the column`);
        }
        for (const cell of body.querySelectorAll('th, td')) {
          const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
          for (let node = walk.nextNode(); node; node = walk.nextNode()) {
            // A break after a hyphen or slash is normal; inside a short word it is not.
            for (const m of node.textContent!.matchAll(/[^\s/\u2010-\u2014-]+/g)) {
              if (m[0].length < 2 || m[0].length > 15) continue;
              const range = document.createRange();
              range.setStart(node, m.index!);
              range.setEnd(node, m.index! + m[0].length);
              if (range.getClientRects().length > 1) out.push(`"${m[0]}" is split across lines`);
            }
          }
        }
        return out;
      });
      all.push(...found.map((f) => `${new URL(post.url).pathname} at ${width}: ${f}`));
    }
    expect(all).toEqual([]);
  });
});
