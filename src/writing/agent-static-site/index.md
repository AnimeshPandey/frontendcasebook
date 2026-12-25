---
title: What an AI agent sees on a static site
description: I fetched my two GitHub Pages sites the way an agent-readiness checker does. What a static host can serve, what it can't, and what changed.
date: 2026-12-24T09:00:00+05:30
tags: [agent-architecture, build-tooling, networking]
cases: [static-site-zero-backend, cache-control-static, mcp-host-client-server]
---

{% casey "tldr" %}Most "agent readiness" advice assumes you control the server. On GitHub Pages you control the files and nothing else. Sorted by what it takes, the checks fall into three groups: a line you can add today, a small file to build, and things a static host can't do at all. None of it has been shown to bring visitors, and Pages gives you no logs to find out.{% endcasey %}

On 17 December an agent-readiness checker gave both of my sites the same score: 74 out of 100.

The two sites are about as static as it gets. My portfolio and the Frontend Casebook are built with Eleventy and served from GitHub Pages. There's no server code I can change, only files.

The checker, [is-agentic](https://is-agentic.com/scan/anmshpndy.com), failed each site on two things and gave partial marks on four or five more. Some were fair, and some can't be fixed on this kind of host at all.

## What a checker asks for

The checkers are new, and they don't agree on a list. is-agentic scores 16 to 18 checks, depending on the site, in two tiers, essential and recommended, plus bonus signals. [isitagentready.com](https://isitagentready.com/), which credits Cloudflare in its footer, groups its checks into discoverability, content, bot access, protocol discovery and commerce.

Underneath, they ask the same few questions:

- May an agent read this? Your `robots.txt`, and whether AI crawlers get a page or an error.
- Can it find the good parts? A sitemap, an `llms.txt` file, links between pages and their plain-text versions.
- Can it read a page without running it? Real text in the HTML, one `h1`, headings in order.
- Can it get text instead of HTML? A Markdown version of each page, ideally served from the same URL when the agent asks for it.
- Does it know who you are and when to send someone your way? Structured data, and a few lines of guidance.
- Can it do anything? An MCP server, an agent card, an API catalogue.

## What my sites send

Here's the headline check, the one both sites failed. The agent asks for Markdown and gets HTML:

```text
$ curl -sI -H 'Accept: text/markdown' https://anmshpndy.com/
HTTP/2 200
server: GitHub.com
content-type: text/html; charset=utf-8
cache-control: max-age=600
via: 1.1 varnish
vary: Accept-Encoding
```

The Casebook sends the same headers. A missing page returns a real 404, which is good, but the body is the HTML error page whatever the agent asked for.

The rest went better. Five crawler user agents (GPTBot, ClaudeBot, PerplexityBot, Google-Extended and CCBot) all got a 200 from both sites. Both serve a sitemap, a feed and an `llms.txt`. Both pages have their text in the HTML before any script runs: 15,332 characters on the portfolio's home page and 6,254 on the Casebook's.

Nothing answered at `/.well-known/mcp.json`, `/.well-known/agent-card.json`, `/.well-known/api-catalog` or `/mcp`. Every one was a 404.

## Group 1: one line each

These cost a line of text and a deploy.

### Say what you allow

`robots.txt` says which paths a crawler may fetch, and it became [RFC 9309](https://www.rfc-editor.org/rfc/rfc9309) in 2022. It says nothing about what happens to your text afterwards. In September 2025 Cloudflare published [Content Signals](https://blog.cloudflare.com/content-signals-policy/), one more line that does:

```text
User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=yes
Allow: /
```

`search` covers search indexes, `ai-input` covers feeding your pages to a model while it answers someone, and `ai-train` covers training. Mine says yes to all three, because I want the sites read. Yours might not. Either way, it's a request, and Cloudflare's own post says some companies "might simply ignore them". The RFC is just as plain about `robots.txt`: its rules "are not a form of access authorization."

Naming crawlers one by one is optional when the `*` group already allows everything. The Casebook lists five by name and the portfolio lists none, and the five crawlers I tested got the same 200 from both.

*Update, 26 December 2026:* both sites now say `ai-train=no` and disallow the five tokens whose documented use is training (GPTBot, ClaudeBot, CCBot, Google-Extended and Applebot-Extended). Search and answer crawlers, and fetches a person asks for, are still allowed.

### Link the plain-text versions

If you have Markdown copies of your pages, say so in the HTML. The [llms.txt proposal](https://llmstxt.org/) suggests two links, one from each page to its Markdown and one to the site's `llms.txt`:

```html
<link rel="alternate" type="text/markdown" href="/index.md" title="This page as Markdown" />
<link rel="describedby" type="text/markdown" href="/llms.txt" />
```

### Put the `h1` first

is-agentic gave the portfolio partial marks because "first content heading is H2, not H1". It was right. In the old page's source, an `h2` came 1,159 characters before the `h1`. Screen reader users get the same muddle, so this one was worth fixing for its own sake.

## Group 2: a small file to build

These need a build step, but no server.

### An `llms.txt`

Jeremy Howard proposed it in September 2024: a Markdown file at the root of a site with a title, a one-line summary and lists of links. Mine are very different sizes. The portfolio's is 6,230 bytes, and the Casebook's is 112,222.

The checker's second failure was that neither said when to use the site. That's fair: a list of links tells an agent what exists but says nothing about when to send someone there. The Casebook's file now has this near the top:

```markdown
## When to use this

Point a person to a case here when they:

- want to understand one frontend idea by seeing it break and then fixing it, ...
- are preparing for a frontend interview: every case reads at three levels ...
- need the source behind a claim about browser or framework behaviour: ...
```

Under that sits a section called "If the problem looks like this", with 475 lines that map a symptom, in the words someone might type, to the case that explains it. The portfolio's version is a short paragraph on what to get in touch about.

### Markdown copies of each page

The proposal suggests a Markdown version at the page's URL plus `.md`. On a static site that means building the file next to the HTML. The Casebook does it for every case. The page for one case about hydration is 195,800 bytes of HTML, with its demo, its three reading levels and its quiz. The Markdown is 6,338 bytes, 31 times smaller, and holds the text an agent needs.

The Casebook also builds an `llms-full.txt`, every case in one 841,109-byte file. That file isn't in the proposal, but the documentation sites of [Anthropic](https://platform.claude.com/llms-full.txt), [Cloudflare](https://developers.cloudflare.com/llms-full.txt) and [Vercel](https://vercel.com/docs/llms-full.txt) all publish one, and it suits an agent that wants everything in one request.

### Structured data

JSON-LD in each page says what it is: a `Person` and a `ProfilePage` on the portfolio, a `WebSite` with a search action on the Casebook, a `BlogPosting` for each article. This is old advice from search engines, and the agent checkers look for it too.

Some of it is out of date. My portfolio still has `FAQPage` markup. [Google says](https://developers.google.com/search/updates) FAQ rich results stopped appearing in Search on 7 May 2026, so that block now only helps whatever else reads it.

{% casey "gotcha" %}Read what your structured data says about you before an agent does. Until 22 December, the `Person` block on my portfolio published my phone number and personal email, where every scraper could read them. I took both out while finishing this post.{% endcasey %}

One of the checker's partial marks I'm leaving. It wants an `Organization` with a contact point and a postal address. On a personal site that means publishing where I live, and I won't do that for a score. It also wanted a privacy page, and that was fair. The portfolio counts page loads with Cloudflare Web Analytics, and its contact form sends your name, email address and message through Web3Forms. Its [privacy page](https://anmshpndy.com/privacy/) now says so, and lists everything the site keeps in your browser. It sets no cookies.

## Group 3: you need control of the headers

This is where a static host stops. GitHub Pages serves one file per URL, with headers it chooses.

### Markdown from the same URL

The check both sites failed wants the server to look at the `Accept` header and send Markdown to agents and HTML to browsers, with `Vary: Accept` so caches keep the two apart. Pages sends the same `index.html` to everyone, with `vary: Accept-Encoding`. A separate `index.md` is as close as a static site gets.

### A Markdown 404

Same problem: one error page for everyone, and it's HTML.

### `Link` headers

The llms.txt proposal allows its two links as an HTTP header as well as HTML. isitagentready checks for it. Pages won't send one.

### Cache rules

I found this one by accident. The portfolio repo has a `_headers` file asking for HTML to be revalidated on every request. Every response from the live site, HTML included, has `cache-control: max-age=600`. Pages doesn't read the file and gives no warning. [Netlify](https://docs.netlify.com/manage/routing/headers/) and [Cloudflare Pages](https://developers.cloudflare.com/pages/configuration/headers/) both document a `_headers` file, so it's an easy thing to carry over by mistake. Mine now opens with a comment saying Pages ignores it.

{% casey "tip" %}Whatever a guide tells you to configure, fetch your own site with `curl -sI` afterwards and read the headers. Two minutes with curl showed me a file I'd been trusting for months had never done anything.{% endcasey %}

### An MCP server

Agents can use a site's tools through the Model Context Protocol, but that needs something to answer requests. The Casebook has a read-only MCP server written and tested: 85 lines, three tools (search cases, get a case as Markdown, get a case's quiz), all reading the site's own public files. It runs on a Cloudflare Worker, which isn't deployed, so on the live site `/mcp` is a 404.

[WebMCP](https://developer.chrome.com/docs/ai/webmcp) is meant to cover the other side. A page registers tools with JavaScript or by marking up its forms, so no server is needed. It's a proposed standard in an origin trial from Chrome 149, so I'm waiting.

The way out of this group is something in front of Pages that can change responses: a Worker, a proxy, or a host that reads header files. Until then, these checks stay red.

## What changed

I fixed what I could on 18 December and rescanned both sites on is-agentic's website on the morning of 24 December. The Casebook went from 74 to 78. The portfolio went down, from 74 to 64. That afternoon it got a privacy page and a renamed heading in its `llms.txt`, and a second rescan gave it 67. By that night the Casebook had its own privacy page too, and a rescan gave it 79. The table below uses each site's last rescan.

![is-agentic's report for anmshpndy.com: 67 out of 100, "Important blockers remain", snapshot 24 December 2026](images/is-agentic-anmshpndy.png)

Most of the drop comes from a check the 17 December report didn't show. When I moved the Casebook off my portfolio onto its own domain, the old `/cases/` addresses became small HTML pages that send you on with a meta refresh and a line of JavaScript. An agent that runs neither sees a near-empty page, and is-agentic counts that as a failed essential check. Pages has no redirect rules of its own. Even [jekyll-redirect-from](https://github.com/jekyll/jekyll-redirect-from), the redirect plugin Pages supports, works by "serving an HTML file with an HTTP-REFRESH meta tag". So that one belongs in Group 3. Each stub also carries a canonical link to the new address, so I'm leaving them as they are.

Two smaller new findings took the rest. One looks for the site's API docs in search results, and the portfolio has no API, so it found none. The other gave partial marks for an MCP manifest, because the page mentions MCP.

| Check | 17 Dec | Portfolio | Casebook |
|---|---|---|---|
| Score | 74 | 67 | 79 |
| When-to-use guidance in `llms.txt` | Failed | Passed | Passed |
| `h1` before other headings | Partial | Passed | Passed |
| Old addresses redirect over HTTP | Not flagged | Failed | Not flagged |
| Markdown by `Accept` header | Failed | Failed | Failed |
| Markdown 404 | Partial | Partial | Partial |
| Organization contact and address | Partial | Partial | Partial, address only |
| About, contact and privacy pages | Partial | Passed | Passed |

Both sites now have a when-to section in `llms.txt`, and both pass, but the portfolio's took two tries. In the morning it was headed "When to contact Animesh", and the checker reported no when-to-use guidance at all. The afternoon rescan, with the same section headed "When to use this", passed it. So the checker appears to go by the heading.

## What none of this proves

I can't tell you that any of it brings visitors. I haven't found anyone who has measured that, and I can't measure it myself: GitHub Pages gives site owners no access logs, so I can't see whether any agent has fetched my `llms.txt`, let alone acted on it.

The formats are young. `llms.txt` is a proposal from 2024. Content Signals are a request that a crawler may ignore. WebMCP is in a trial. A checker's score measures how closely you follow its list, which is a different thing from how useful your site is to an agent.

I did it anyway, because most of it is cheap and some of it is useful to people too. The Markdown copies are handy for pasting a case into a chat. The `h1` fix helps screen reader users. And writing a "when to use this" section made me say what the Casebook is for in four lines.

## A checklist for a static site

Do these in an afternoon:

1. Add a `Content-Signal` line to `robots.txt` that says what you allow.
2. Check that AI crawlers get a 200: `curl -sI -A 'GPTBot' https://your-site.example/`.
3. Put the `h1` first in the source, and keep heading levels in order.
4. Link each page's Markdown and your `llms.txt` from the `<head>`.

Build these once:

5. An `llms.txt` with a "when to use this" section in plain words.
6. A Markdown copy of each page, generated next to its HTML.
7. JSON-LD that describes the site and its author. Read what it publishes about you.

Leave these until you have a host that sets headers:

8. Markdown by `Accept` header, with `Vary: Accept`.
9. A Markdown body on 404s.
10. `Link` headers and your own cache rules.
11. A live MCP endpoint.

Then fetch your own site with curl and read what comes back, because that response is all an agent has to go on.
