export type DocumentTypeface = 'nastaliq' | 'narqalam';
export type DocumentPageSize = 'a4' | 'letter';
export type DocumentMarginPreset = 'narrow' | 'normal' | 'wide';

export type DocumentLayout = {
  typeface: DocumentTypeface;
  pageSize: DocumentPageSize;
  margins: DocumentMarginPreset;
  zoom: number;
};

export type KoshurDocument = {
  id: string;
  schemaVersion: number;
  title: string;
  content: string;
  preview: string;
  wordCount: number;
  favourite: boolean;
  deletedAt: number | null;
  layout: DocumentLayout;
  createdAt: number;
  updatedAt: number;
};

export type RevisionReason = 'autosave' | 'manual' | 'restore';

export type DocumentRevision = {
  id: string;
  documentId: string;
  title: string;
  content: string;
  preview: string;
  wordCount: number;
  createdAt: number;
  reason: RevisionReason;
};

export type RecoveryDraft = {
  documentId: string;
  document: KoshurDocument;
  createdAt: number;
};

export const DOCUMENT_SCHEMA_VERSION = 3;

export const DEFAULT_DOCUMENT_LAYOUT: DocumentLayout = {
  typeface: 'nastaliq',
  pageSize: 'a4',
  margins: 'normal',
  zoom: 1,
};

export function migrateDocumentLayout(layout?: Partial<DocumentLayout> | null): DocumentLayout {
  const zoom = typeof layout?.zoom === 'number' && Number.isFinite(layout.zoom)
    ? Math.min(1.25, Math.max(0.75, layout.zoom))
    : DEFAULT_DOCUMENT_LAYOUT.zoom;
  return {
    typeface: layout?.typeface === 'narqalam' ? 'narqalam' : 'nastaliq',
    pageSize: layout?.pageSize === 'letter' ? 'letter' : 'a4',
    margins: layout?.margins === 'narrow' || layout?.margins === 'wide'
      ? layout.margins
      : 'normal',
    zoom,
  };
}

export const EMPTY_CONTENT = JSON.stringify({
  type: 'doc',
  content: [{ type: 'paragraph' }],
});
