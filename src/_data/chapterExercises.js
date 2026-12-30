// The book chapters that have a guide's exercise at the end. One line here adds one. The words and the
// tests are the guide's own, so the two cannot drift apart.
const fs = require('node:fs');
const path = require('node:path');

const CHAPTERS = {
  '111-the-model-gateway': 'ai/llm-gateway',
  '174-retrieval-that-respects-permissions': 'ai/permission-aware-retrieval',
  '175-cursor-pagination-that-holds': 'backend/pagination',
};

module.exports = async () => Object.fromEntries(await Promise.all(Object.entries(CHAPTERS).map(async ([chapter, guide]) => {
  const slug = guide.split('/')[1];
  const { default: exercise, solution } = await import(`../exercises/${slug}.mjs`);
  const page = fs.readFileSync(path.join(__dirname, '..', 'guides', `${guide}.md`), 'utf8');
  const prompt = page.split('\n### Write it in the page\n')[1]?.split('<div class="lesson-step"')[0].trim();
  if (!prompt) throw new Error(`${guide} has no "Write it in the page" section`);
  return [chapter, { slug, guide, prompt, solution, starter: exercise.write.starter }];
})));
