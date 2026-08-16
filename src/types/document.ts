export type KoshurDocument = {
  id: string;
  schemaVersion: number;
  title: string;
  content: string;
  preview: string;
  wordCount: number;
  favourite: boolean;
  deletedAt: number | null;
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

export const DOCUMENT_SCHEMA_VERSION = 2;

export const EMPTY_CONTENT = JSON.stringify({
  type: 'doc',
  content: [{ type: 'paragraph' }],
});
