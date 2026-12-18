/**
 * Plugin hast de Sätteri: convierte los enlaces markdown que empiezan con "⎋"
 * en botones, sin tocar el contenido de los posts:
 *
 *   [⎋ Descargar](url) | [⎋ Releases](url)
 *
 * - Quita el "⎋", agrega la clase `link-button` y un ícono según el destino.
 * - Si un párrafo solo tiene botones (y separadores como "|" o "𛰍"),
 *   lo convierte en una fila `link-buttons` sin los separadores.
 * Funciona en .md y .mdx.
 */
import { defineHastPlugin } from 'satteri';
import { siGithub, siYoutube, siPypi } from 'simple-icons';

const MARK = '⎋';
const SEPARATOR = /^[\s|𛰍•—–-]*$/u;

const svg = (props, d) => ({
  type: 'element',
  tagName: 'svg',
  properties: { ariaHidden: 'true', ...props },
  children: [{ type: 'element', tagName: 'path', properties: { d }, children: [] }],
});
const stroke = (d) => svg({ viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }, d);
const filled = (d) => svg({ viewBox: '0 0 24 24', fill: 'currentColor' }, d);

function iconFor(href = '', label = '') {
  const h = href.toLowerCase();
  if (/\.(dmg|zip|exe|pkg|msi|pdf)(\?|$)|\/download\//.test(h) || /descarg/i.test(label)) return stroke('M8 2v8.5M4.5 7 8 10.5 11.5 7M3 13.5h10');
  if (h.includes('github.com')) return filled(siGithub.path);
  if (h.includes('youtube.com') || h.includes('youtu.be')) return filled(siYoutube.path);
  if (h.includes('pypi.org')) return filled(siPypi.path);
  return stroke('M5 11 11 5M6 5h5v5');
}

const textOf = (node) =>
  node.type === 'text' ? node.value : (node.children ?? []).map(textOf).join('');

const isMarked = (node) =>
  node?.type === 'element' && node.tagName === 'a' && textOf(node).trimStart().startsWith(MARK);

const isButton = (node) =>
  node?.type === 'element' && (node.properties?.className ?? []).includes('link-button');

// Copia plana a objetos hast normales (los nodos del visitor son de solo lectura)
const plain = (node) => JSON.parse(JSON.stringify(node));

function toButton(a) {
  const node = plain(a);
  const href = String(node.properties?.href ?? '');
  const label = textOf(node).trimStart().slice(MARK.length).trim();
  const first = node.children[0];
  if (first?.type === 'text') first.value = first.value.trimStart().slice(MARK.length).trimStart();
  const className = [].concat(node.properties?.className ?? [], 'link-button');
  const external = /^https?:\/\//.test(href) ? { target: '_blank', rel: ['noopener', 'noreferrer'] } : {};
  return {
    ...node,
    properties: { ...node.properties, ...external, className },
    children: [iconFor(href, label), { type: 'element', tagName: 'span', properties: {}, children: node.children }],
  };
}

export default defineHastPlugin({
  name: 'link-buttons',
  element: {
    filter: ['p', 'li'],
    visit(node) {
      const kids = node.children ?? [];
      if (!kids.some(isMarked)) return;
      const children = kids.map((k) => (isMarked(k) ? toButton(k) : plain(k)));
      const base = plain({ ...node, children: [] });

      const onlyButtons =
        node.tagName === 'p' &&
        children.every((k) => isButton(k) || (k.type === 'text' && SEPARATOR.test(k.value)));
      if (onlyButtons) {
        return { ...base, properties: { ...base.properties, className: ['link-buttons'] }, children: children.filter(isButton) };
      }
      return { ...base, children };
    },
  },
});
