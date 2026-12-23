import { meta } from './util.js';

const name = (a) => a.type === 'JSXAttribute' && a.name.name;

function styleHasAspectRatio(attr) {
  const e = attr?.value?.expression;
  return e?.type === 'ObjectExpression' && e.properties.some((p) => p.type === 'Property' && (p.key.name ?? p.key.value) === 'aspectRatio');
}

export default {
  meta: meta('aspect-ratio-media', 'Require width and height on img', {
    dimensions: 'This <img> has no width and height, so the page jumps when it loads. Set both (keep height: auto in CSS) or give it a CSS aspect-ratio.',
  }),
  create(context) {
    return {
      JSXOpeningElement(node) {
        if (node.name.type !== 'JSXIdentifier' || node.name.name !== 'img') return;
        if (node.attributes.some((a) => a.type === 'JSXSpreadAttribute')) return;
        const names = new Set(node.attributes.map(name));
        if (names.has('width') && names.has('height')) return;
        if (styleHasAspectRatio(node.attributes.find((a) => name(a) === 'style'))) return;
        context.report({ node, messageId: 'dimensions' });
      },
    };
  },
};
