import {
  DOCUMENT_SCHEMA_VERSION,
  DEFAULT_DOCUMENT_LAYOUT,
  DocumentLayout,
  DocumentRevision,
  EMPTY_CONTENT,
  KoshurDocument,
  migrateDocumentLayout,
  RevisionReason,
} from '../types/document';

const now = Date.now();

export const sampleContent = JSON.stringify({
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 1, textAlign: 'right' },
      content: [{ type: 'text', text: 'میٛون گاش' }],
    },
    {
      type: 'paragraph',
      attrs: { textAlign: 'right' },
      content: [
        {
          type: 'text',
          text: 'کأشُر زَبان چھِ اَسہِ ہُند تہذیٖبی ورثہٕ۔ یِم لفظ چھِ اَسہِ ہُند یاد تہٕ پہچان سنبھالان۔',
        },
      ],
    },
    {
      type: 'paragraph',
      attrs: { textAlign: 'right' },
      content: [
        { type: 'text', text: 'Write naturally. Speak freely. Keep every word yours.' },
      ],
    },
  ],
});

export const seeds: KoshurDocument[] = [
  {
    id: 'welcome-to-koshur',
    schemaVersion: DOCUMENT_SCHEMA_VERSION,
    title: 'میٛون گاش',
    content: sampleContent,
    preview: 'کأشُر زَبان چھِ اَسہِ ہُند تہذیٖبی ورثہٕ…',
    wordCount: 21,
    favourite: true,
    deletedAt: null,
    layout: { ...DEFAULT_DOCUMENT_LAYOUT },
    createdAt: now - 1000 * 60 * 60 * 24 * 4,
    updatedAt: now - 1000 * 60 * 18,
  },
  {
    id: 'spring-notes',
    schemaVersion: DOCUMENT_SCHEMA_VERSION,
    title: 'بہارِ کأشُر',
    content: EMPTY_CONTENT,
    preview: 'وادی منز نوٚو بہار…',
    wordCount: 64,
    favourite: false,
    deletedAt: null,
    layout: { ...DEFAULT_DOCUMENT_LAYOUT },
    createdAt: now - 1000 * 60 * 60 * 24 * 9,
    updatedAt: now - 1000 * 60 * 60 * 24,
  },
  {
    id: 'family-stories',
    schemaVersion: DOCUMENT_SCHEMA_VERSION,
    title: 'گَرٕکۍ کتھہٕ',
    content: EMPTY_CONTENT,
    preview: 'دادی ہٕنز کتھ یاد تھاوُن…',
    wordCount: 128,
    favourite: false,
    deletedAt: null,
    layout: { ...DEFAULT_DOCUMENT_LAYOUT },
    createdAt: now - 1000 * 60 * 60 * 24 * 20,
    updatedAt: now - 1000 * 60 * 60 * 24 * 6,
  },
];

export function createBlankDocument(): KoshurDocument {
  const timestamp = Date.now();
  return {
    id: `document-${timestamp}`,
    schemaVersion: DOCUMENT_SCHEMA_VERSION,
    title: 'Untitled document',
    content: EMPTY_CONTENT,
    preview: 'Start writing in Kashmiri…',
    wordCount: 0,
    favourite: false,
    deletedAt: null,
    layout: { ...DEFAULT_DOCUMENT_LAYOUT },
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function sortDocuments(documents: KoshurDocument[]) {
  return [...documents].sort((a, b) => b.updatedAt - a.updatedAt);
}

export type DocumentSort = 'updated' | 'created' | 'title';

export function documentText(document: KoshurDocument) {
  const values: string[] = [document.title, document.preview];
  try {
    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object') return;
      if ('text' in node && typeof node.text === 'string') values.push(node.text);
      if ('content' in node && Array.isArray(node.content)) node.content.forEach(walk);
    };
    walk(JSON.parse(document.content));
  } catch {
    values.push(document.content);
  }
  return values.join(' ');
}

export function searchDocuments(documents: KoshurDocument[], query: string) {
  const needle = query.trim().normalize('NFC').toLocaleLowerCase();
  if (!needle) return documents;
  return documents.filter((document) =>
    documentText(document).normalize('NFC').toLocaleLowerCase().includes(needle),
  );
}

export function sortDocumentsBy(documents: KoshurDocument[], sort: DocumentSort) {
  return [...documents].sort((a, b) => {
    if (sort === 'created') return b.createdAt - a.createdAt;
    if (sort === 'title') return a.title.localeCompare(b.title, ['ks', 'en']);
    return b.updatedAt - a.updatedAt;
  });
}

export function duplicateDocument(source: KoshurDocument): KoshurDocument {
  const timestamp = Date.now();
  return {
    ...source,
    id: `document-${timestamp}-${Math.random().toString(36).slice(2, 7)}`,
    title: `${source.title} copy`,
    favourite: false,
    deletedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function createRevision(
  document: KoshurDocument,
  reason: RevisionReason,
): DocumentRevision {
  const timestamp = Date.now();
  return {
    id: `revision-${document.id}-${timestamp}-${Math.random().toString(36).slice(2, 6)}`,
    documentId: document.id,
    title: document.title,
    content: document.content,
    preview: document.preview,
    wordCount: document.wordCount,
    createdAt: timestamp,
    reason,
  };
}

const legacyDisplaySpelling = 'کٔشیٖر';
const approvedDisplaySpelling = 'کأشُر';

type MigratableDocument = Omit<Partial<KoshurDocument>, 'layout'>
  & Pick<KoshurDocument, 'id' | 'title' | 'content' | 'preview' | 'wordCount' | 'createdAt' | 'updatedAt'>
  & { layout?: Partial<DocumentLayout> | null };

export function migrateDocument(document: MigratableDocument): KoshurDocument {
  const replace = (value: string) => value.split(legacyDisplaySpelling).join(approvedDisplaySpelling);
  return {
    ...document,
    schemaVersion: DOCUMENT_SCHEMA_VERSION,
    title: replace(document.title),
    preview: replace(document.preview),
    content: replace(document.content),
    favourite: Boolean(document.favourite),
    deletedAt: typeof document.deletedAt === 'number' ? document.deletedAt : null,
    layout: migrateDocumentLayout(document.layout),
  };
}
