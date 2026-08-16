const ALLOWED_ELEMENTS = new Set([
  'A',
  'B',
  'BLOCKQUOTE',
  'BR',
  'CODE',
  'EM',
  'H1',
  'H2',
  'H3',
  'HR',
  'I',
  'LI',
  'OL',
  'P',
  'PRE',
  'S',
  'STRIKE',
  'STRONG',
  'U',
  'UL',
]);

const REMOVED_WITH_CONTENT = new Set([
  'BUTTON',
  'EMBED',
  'FORM',
  'IFRAME',
  'INPUT',
  'LINK',
  'META',
  'OBJECT',
  'SCRIPT',
  'STYLE',
  'SVG',
  'TEXTAREA',
]);

export function cleanPastedText(text: string) {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/^\uFEFF/, '');
}

export function safeLinkHref(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^(https?:|mailto:|tel:)/iu.test(trimmed)) return trimmed;
  if (/^[\p{L}\p{N}][^\s]*\.[^\s]+$/u.test(trimmed)) return `https://${trimmed}`;
  return null;
}

export function cleanPastedHtml(html: string) {
  if (typeof DOMParser === 'undefined') {
    return cleanPastedText(html)
      .replace(/<(script|style|iframe|object|embed|form)\b[^>]*>[\s\S]*?<\/\1>/giu, '')
      .replace(/\s(?:style|class|id|on\w+)=(?:"[^"]*"|'[^']*'|[^\s>]+)/giu, '');
  }

  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const clean = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
        continue;
      }
      if (child.nodeType === Node.TEXT_NODE) {
        child.textContent = cleanPastedText(child.textContent ?? '');
        continue;
      }
      if (!(child instanceof HTMLElement)) {
        child.remove();
        continue;
      }
      if (REMOVED_WITH_CONTENT.has(child.tagName)) {
        child.remove();
        continue;
      }

      clean(child);
      if (!ALLOWED_ELEMENTS.has(child.tagName)) {
        child.replaceWith(...Array.from(child.childNodes));
        continue;
      }

      const href = child.tagName === 'A' ? safeLinkHref(child.getAttribute('href') ?? '') : null;
      for (const attribute of Array.from(child.attributes)) child.removeAttribute(attribute.name);
      if (href) {
        child.setAttribute('href', href);
        child.setAttribute('rel', 'noopener noreferrer');
        child.setAttribute('target', '_blank');
      } else if (child.tagName === 'A') {
        child.replaceWith(...Array.from(child.childNodes));
      }
    }
  };

  clean(parsed.body);
  return parsed.body.innerHTML;
}
