const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const SHELL = [
  'public/assets/styles/foundation.css',
  'public/assets/theme.css',
  'public/assets/platform/chrome.css',
  'public/assets/platform/prefs-chrome.css',
  'public/assets/platform/shell.css',
  'public/assets/styles/components/button.css',
];

module.exports = class {
  data() {
    return { permalink: '/assets/css/casebook-bundle.css', eleventyExcludeFromCollections: true };
  }
  render() {
    const entry = read('src/assets/css/casebook.css');
    const imports = [...entry.matchAll(/@import url\('\.\/([^']+)'\);/g)].map((m) => `src/assets/css/${m[1]}`);
    if (imports.length < 7) throw new Error(`casebook.css: expected 7 @imports, found ${imports.length}`);
    return [...SHELL, ...imports].map((p) => `/* ${path.basename(p)} */\n${read(p)}`).join('\n');
  }
};
