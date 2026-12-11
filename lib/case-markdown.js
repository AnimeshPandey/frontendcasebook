const TONES = ['junior', 'mid', 'staff'];

function stripBalancedToneBlocks(html, tonesToStrip) {
  let result = html;
  tonesToStrip.forEach((tone) => {
    const marker = `class="tone-${tone}"`;
    let searchFrom = 0;
    for (;;) {
      const markerIdx = result.indexOf(marker, searchFrom);
      if (markerIdx === -1) break;
      const divStart = result.lastIndexOf('<div', markerIdx);
      if (divStart === -1) {
        searchFrom = markerIdx + marker.length;
        continue;
      }
      // Walk forward counting <div>/</div> depth to find the true matching
      // close, rather than a naive non-greedy regex that would stop at the
      // first </div> even if this tone block contains a nested <div>.
      let depth = 0;
      let pos = divStart;
      let closeEnd = -1;
      while (pos < result.length) {
        const nextOpen = result.indexOf('<div', pos);
        const nextClose = result.indexOf('</div>', pos);
        if (nextClose === -1) break;
        if (nextOpen !== -1 && nextOpen < nextClose) {
          depth += 1;
          pos = nextOpen + 4;
        } else {
          depth -= 1;
          pos = nextClose + 6;
          if (depth === 0) {
            closeEnd = pos;
            break;
          }
        }
      }
      if (closeEnd === -1) break;
      result = result.slice(0, divStart) + result.slice(closeEnd);
      searchFrom = divStart;
    }
  });
  return result;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', mdash: '—', ndash: '–', hellip: '…', rarr: '→', larr: '←', times: '×' };
const decode = (t) =>
  t.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
    if (ENTITIES[e]) return ENTITIES[e];
    const n = e[0] === '#' ? (e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : NaN;
    return n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
  });

function caseMarkdown(source, tone = 'junior') {
  const pre = [];
  let s = stripBalancedToneBlocks(String(source).replace(/^---[\s\S]*?---\s*/, ''), TONES.filter((t) => t !== tone))
    .replace(/\{#[\s\S]*?#\}|\{%[\s\S]*?%\}|\{\{[\s\S]*?\}\}/g, '')
    .replace(/<(script|style|svg|template|button|select|textarea|noscript)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, (_, code) => {
      pre.push(decode(code.replace(/<[^>]+>/g, '')).replace(/^\n+|\s+$/g, ''));
      return `\n\n@@PRE${pre.length - 1}@@\n\n`;
    })
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n\n## $1\n\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n\n### $1\n\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, '**$2**')
    .replace(/<(em|i)>([\s\S]*?)<\/\1>/gi, '_$2_')
    .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<\/(p|div|section|ul|ol|blockquote|figure|figcaption|table|tr)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  s = decode(s);
  const blocks = s.split(/\n\s*\n/).map((b) =>
    b.split('\n').map((l) => l.trim()).filter(Boolean)
      .reduce((out, l) => (out && !/^(- |#)/.test(l) ? `${out} ${l}` : out ? `${out}\n${l}` : l), '')
      .replace(/[ \t]+/g, ' ')
  ).filter(Boolean);
  return blocks.join('\n\n').replace(/@@PRE(\d+)@@/g, (_, i) => '```\n' + pre[i] + '\n```') + '\n';
}

module.exports = { stripBalancedToneBlocks, caseMarkdown };
