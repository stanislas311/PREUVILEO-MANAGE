import sanitizeHtml from 'sanitize-html';

export const AGENCY_LOGO_SOURCE = '/api/settings/logo';
export const MAX_DOCUMENT_HTML_LENGTH = 200_000;

const ALLOWED_TAGS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  's',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'hr',
  'img',
  'a',
];

const ALLOWED_ATTRIBUTES: sanitizeHtml.IOptions['allowedAttributes'] = {
  a: ['href', 'title', 'target', 'rel'],
  img: ['src', 'alt'],
  hr: ['data-page-break'],
  td: ['colspan', 'rowspan'],
  th: ['colspan', 'rowspan'],
  ol: ['start'],
};

function safeLinkAttributes(attributes: Record<string, string>): Record<string, string> {
  const href = typeof attributes.href === 'string' ? attributes.href.trim() : '';
  if (!/^(https?:|mailto:|tel:)/i.test(href)) {
    return {};
  }
  const next: Record<string, string> = { href };
  if (typeof attributes.title === 'string' && attributes.title.trim()) {
    next.title = attributes.title.trim();
  }
  if (attributes.target === '_blank') {
    next.target = '_blank';
    next.rel = 'noopener noreferrer';
  }
  return next;
}

function safeImageAttributes(attributes: Record<string, string>): Record<string, string> {
  const source = typeof attributes.src === 'string' ? attributes.src.trim() : '';
  if (source !== AGENCY_LOGO_SOURCE) {
    return {};
  }
  return {
    src: AGENCY_LOGO_SOURCE,
    alt: typeof attributes.alt === 'string' && attributes.alt.trim()
      ? attributes.alt.trim()
      : "Logo de l'agence",
  };
}

export function sanitizeDocumentHtml(value: string): string {
  if (value.length > MAX_DOCUMENT_HTML_LENGTH) {
    throw new Error('Le contenu du document est trop long.');
  }

  return sanitizeHtml(value, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: ALLOWED_ATTRIBUTES,
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: [] },
    disallowedTagsMode: 'discard',
    exclusiveFilter: (frame) => frame.tag === 'img' && frame.attribs.src !== AGENCY_LOGO_SOURCE,
    transformTags: {
      a: (_tagName, attributes) => ({ tagName: 'a', attribs: safeLinkAttributes(attributes) }),
      img: (_tagName, attributes) => ({ tagName: 'img', attribs: safeImageAttributes(attributes) }),
    },
  });
}
