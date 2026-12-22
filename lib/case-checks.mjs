// Reads the checks out of a rendered case page (markup from the check shortcode in lib/components.js).
const text = (s) => s.replace(/<\/?code>/g, '`').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const field = (block, cls) => { const m = block.match(new RegExp(`<p class="case-check__${cls}">([\\s\\S]*?)</p>`)); return m ? text(m[1]) : ''; };
export const LEVELS = ['junior', 'mid', 'staff'];

export function parseChecks(html) {
  return html.split('<div class="case-check" data-check="').slice(1).map((chunk) => {
    const kind = chunk.slice(0, chunk.indexOf('"'));
    const level = chunk.slice(0, chunk.indexOf('>')).match(/ data-level="(\w+)"/)?.[1];
    const block = chunk.slice(0, chunk.indexOf('</p>', chunk.indexOf('<p class="case-check__why">')) + 4);
    const options = [...block.matchAll(/<button class="case-check__opt"( data-correct)?>([\s\S]*?)<\/button>/g)].map(([, ok, o]) => ({ text: text(o), correct: Boolean(ok) }));
    return { kind, level: LEVELS.includes(level) ? level : 'mid', question: field(block, 'q'), options: options.map((o) => o.text), correct: options.findIndex((o) => o.correct), why: field(block, 'why'), hint: field(block, 'hint') || undefined };
  });
}
