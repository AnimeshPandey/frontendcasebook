let parse;
export async function loadParser() {
  ({ parse } = await import('../../vendor/acorn.js'));
}

export const MAX_BYTES = 100 * 1024;
export const MAIN = 'main.js';

const LOOPS = new Set(['WhileStatement', 'DoWhileStatement', 'ForStatement', 'ForInStatement', 'ForOfStatement']);
const LIBRARY = ['casebook/net', 'casebook/agent'];
const GIVEN_IMPORT = /\b(from|import)(\s*)(['"])\.\/(?:starter\/)?([\w.-]+)\3/g;
const id = (name) => `casebook-files/${name}`;
const list = (names) => names.filter((n) => n.endsWith('.js')).join(', ');

export class CodeError extends Error {
  constructor(message, file, line) {
    super(message);
    this.name = 'CodeError';
    this.file = file;
    this.line = line;
  }
}

export function sizeOf(files) {
  return Object.values(files).reduce((sum, text) => sum + new TextEncoder().encode(text).length, 0);
}

function children(node) {
  const out = [];
  for (const key in node) {
    const value = node[key];
    if (Array.isArray(value)) out.push(...value.filter((v) => v && typeof v.type === 'string'));
    else if (value && typeof value.type === 'string') out.push(value);
  }
  return out;
}

export function prepareModule(file, source, names) {
  let ast;
  try {
    ast = parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  } catch (e) {
    const deep = !(e instanceof SyntaxError) || e.message.startsWith('Not enough stack');
    throw new CodeError(deep ? 'This file is nested too deeply to read.' : e.message.replace(/ \(\d+:\d+\)$/, ''), file, e.loc?.line ?? 1);
  }

  const edits = [];
  const stack = [ast];
  while (stack.length) {
    const node = stack.pop();
    if (LOOPS.has(node.type)) {
      const check = `__casebookLoop(${JSON.stringify(`${file} line ${node.loc.start.line}`)});`;
      const { body } = node;
      if (body.type === 'BlockStatement') edits.push([body.start + 1, 0, check]);
      else edits.push([body.start, 0, `{${check}`], [body.end, 0, '}']);
    }
    const from = /^(Import(Declaration|Expression)|Export(Named|All)Declaration)$/.test(node.type) ? node.source : null;
    if (from?.type === 'Literal' && !LIBRARY.includes(from.value)) {
      const name = String(from.value).replace(/^\.\//, '');
      if (String(from.value).startsWith('casebook')) {
        throw new CodeError(`There is no "${from.value}". The helpers are ${LIBRARY.join(', ')}.`, file, from.loc.start.line);
      }
      if (!String(from.value).startsWith('./')) {
        throw new CodeError(`"${from.value}" can't be imported here. Only this challenge's own files can: ${list(names)}.`, file, from.loc.start.line);
      }
      if (!names.includes(name) || !name.endsWith('.js')) {
        throw new CodeError(`There is no file called "${from.value}". This challenge has ${list(names)}.`, file, from.loc.start.line);
      }
      edits.push([from.start, from.end - from.start, JSON.stringify(id(name))]);
    }
    stack.push(...children(node).reverse());
  }

  edits.sort((a, b) => a[0] - b[0]);
  let out = '';
  let at = 0;
  for (const [start, length, text] of edits) {
    out += source.slice(at, start) + text;
    at = start + length;
  }
  return out + source.slice(at);
}

// The site's own files: imports are pointed at the right place, loops are left alone.
export const prepareGiven = (source) => source.replace(GIVEN_IMPORT, (_, word, gap, q, name) => `${word}${gap}${q}${id(name)}${q}`);

export function prepareFiles(files, { trusted = [] } = {}) {
  const names = Object.keys(files);
  const modules = {};
  for (const name of names.filter((n) => n.endsWith('.js'))) {
    modules[name] = trusted.includes(name) ? prepareGiven(files[name]) : prepareModule(name, files[name], names);
  }
  const html = files['index.html'] ?? '';
  const script = html.search(/<script\b/i);
  if (script !== -1) throw new CodeError('Scripts in index.html are switched off here. Put the code in main.js.', 'index.html', html.slice(0, script).split('\n').length);
  const texts = Object.fromEntries(names.filter((n) => !/\.(js|html|css)$/.test(n)).map((n) => [n, files[n]]));
  return { modules, html, css: files['styles.css'] ?? '', texts };
}

const dataUrl = (name, code) => `data:text/javascript;file=${name};charset=utf-8,${encodeURIComponent(code)}`;
const inScript = (code) => code.replace(/<(?=\/script|!--)/gi, '\\x3C');

// No nonce here: browsers pass one on to imports, which would let code load modules from anywhere.
const POLICY = "default-src 'none'; script-src 'unsafe-inline' data:; worker-src 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'";

export function buildDocument({ modules, html, css, texts = {} }, { runtime, net = '', agent = {}, tape, tests, config }) {
  const imports = { 'casebook-tape': dataUrl('tape.js', prepareGiven(tape)), 'casebook-tests': dataUrl('tests.js', tests ?? 'export default []'), 'casebook/net': dataUrl('net.js', net), 'casebook/agent': dataUrl('agent.js', agent.adapter ?? ''), '@frontendcasebook/agent-tape': dataUrl('agent-tape.js', agent.player ?? '') };
  for (const [name, code] of Object.entries(modules)) imports[id(name)] = dataUrl(name, code);
  const json = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${POLICY}">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Preview</title>
<style>:where(body) { background: #fff; color: #000; }</style>
<script>window.__casebook = ${json({ ...config, css, files: texts })}</script>
<script>${inScript(runtime)}</script>
<script type="importmap">${json({ imports })}</script>
<script type="module">import tape from 'casebook-tape'; import tests from 'casebook-tests'; __casebookStart(tape, tests);</script>
<script type="module">import '${id(MAIN)}';</script>
</head><body>${html}</body></html>`;
}
