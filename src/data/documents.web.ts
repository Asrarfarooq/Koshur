import { DocumentRevision, KoshurDocument, RecoveryDraft, RevisionReason } from '../types/document';
import {
  createBlankDocument,
  createRevision,
  duplicateDocument,
  migrateDocument,
  seeds,
  sortDocuments,
} from './documents.shared';

const DOCUMENTS_KEY = 'koshur.documents.v1';
const REVISIONS_KEY = 'koshur.revisions.v1';
const RECOVERY_KEY = 'koshur.recovery.v1';
const SNAPSHOT_INTERVAL = 60_000;
const MAX_REVISIONS_PER_DOCUMENT = 24;

function readJson<T>(key: string, fallback: T): T {
  try {
    const saved = globalThis.localStorage?.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  globalThis.localStorage?.setItem(key, JSON.stringify(value));
}

function readDocuments(): KoshurDocument[] {
  return readJson<KoshurDocument[]>(DOCUMENTS_KEY, seeds).map(migrateDocument);
}

function writeDocuments(documents: KoshurDocument[]) {
  writeJson(DOCUMENTS_KEY, sortDocuments(documents));
}

function readRevisions(): DocumentRevision[] {
  return readJson<DocumentRevision[]>(REVISIONS_KEY, []);
}

function readRecovery(): RecoveryDraft[] {
  return readJson<RecoveryDraft[]>(RECOVERY_KEY, []);
}

function setRecovery(document: KoshurDocument) {
  const drafts = readRecovery().filter((draft) => draft.documentId !== document.id);
  drafts.push({ documentId: document.id, document, createdAt: Date.now() });
  writeJson(RECOVERY_KEY, drafts);
}

function clearRecovery(documentId: string, expectedDocument?: KoshurDocument) {
  writeJson(RECOVERY_KEY, readRecovery().filter((draft) =>
    draft.documentId !== documentId
      || Boolean(expectedDocument && JSON.stringify(draft.document) !== JSON.stringify(expectedDocument)),
  ));
}

function appendRevision(document: KoshurDocument, reason: RevisionReason, force = false) {
  const revisions = readRevisions();
  const latest = revisions
    .filter((revision) => revision.documentId === document.id)
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  const changed = latest?.content !== document.content || latest?.title !== document.title;
  if (!force && (!changed || (latest && Date.now() - latest.createdAt < SNAPSHOT_INTERVAL))) return;

  const next = [createRevision(document, reason), ...revisions];
  const counts = new Map<string, number>();
  const trimmed = next.filter((revision) => {
    const count = counts.get(revision.documentId) ?? 0;
    counts.set(revision.documentId, count + 1);
    return count < MAX_REVISIONS_PER_DOCUMENT;
  });
  writeJson(REVISIONS_KEY, trimmed);
}

export const DocumentRepository = {
  async list(): Promise<KoshurDocument[]> {
    const stored = readDocuments();
    writeDocuments(stored);
    return sortDocuments(stored);
  },

  async create(): Promise<KoshurDocument> {
    const document = createBlankDocument();
    await this.save(document);
    return document;
  },

  async save(document: KoshurDocument): Promise<void> {
    const nextDocument = migrateDocument(document);
    setRecovery(nextDocument);
    const documents = readDocuments();
    const previous = documents.find((item) => item.id === nextDocument.id);
    const index = documents.findIndex((item) => item.id === nextDocument.id);
    if (index === -1) documents.unshift(nextDocument);
    else documents[index] = nextDocument;
    writeDocuments(documents);
    if (!previous || previous.content !== nextDocument.content || previous.title !== nextDocument.title) {
      appendRevision(nextDocument, 'autosave');
    }
    clearRecovery(nextDocument.id, nextDocument);
  },

  async stageRecovery(document: KoshurDocument): Promise<void> {
    setRecovery(migrateDocument(document));
  },

  async duplicate(documentId: string): Promise<KoshurDocument> {
    const source = readDocuments().find((document) => document.id === documentId);
    if (!source) throw new Error('Document not found');
    const copy = duplicateDocument(source);
    await this.save(copy);
    appendRevision(copy, 'manual', true);
    return copy;
  },

  async setFavourite(documentId: string, favourite: boolean): Promise<KoshurDocument> {
    const document = readDocuments().find((item) => item.id === documentId);
    if (!document) throw new Error('Document not found');
    const next = { ...document, favourite, updatedAt: Date.now() };
    await this.save(next);
    return next;
  },

  async softDelete(documentId: string): Promise<KoshurDocument> {
    const document = readDocuments().find((item) => item.id === documentId);
    if (!document) throw new Error('Document not found');
    appendRevision(document, 'manual', true);
    const timestamp = Date.now();
    const next = { ...document, deletedAt: timestamp, updatedAt: timestamp };
    await this.save(next);
    return next;
  },

  async restore(documentId: string): Promise<KoshurDocument> {
    const document = readDocuments().find((item) => item.id === documentId);
    if (!document) throw new Error('Document not found');
    const next = { ...document, deletedAt: null, updatedAt: Date.now() };
    await this.save(next);
    return next;
  },

  async revisions(documentId: string): Promise<DocumentRevision[]> {
    return readRevisions()
      .filter((revision) => revision.documentId === documentId)
      .sort((a, b) => b.createdAt - a.createdAt);
  },

  async snapshot(document: KoshurDocument): Promise<void> {
    appendRevision(document, 'manual', true);
  },

  async restoreRevision(document: KoshurDocument, revision: DocumentRevision): Promise<KoshurDocument> {
    appendRevision(document, 'restore', true);
    const next = {
      ...document,
      title: revision.title,
      content: revision.content,
      preview: revision.preview,
      wordCount: revision.wordCount,
      updatedAt: Date.now(),
    };
    await this.save(next);
    return next;
  },

  async recovery(documentId: string): Promise<RecoveryDraft | null> {
    const savedDraft = readRecovery().find((item) => item.documentId === documentId) ?? null;
    if (!savedDraft) return null;
    const draft = { ...savedDraft, document: migrateDocument(savedDraft.document) };
    const current = readDocuments().find((document) => document.id === documentId);
    if (
      current
      && current.content === draft.document.content
      && current.title === draft.document.title
      && JSON.stringify(current.layout) === JSON.stringify(draft.document.layout)
    ) {
      clearRecovery(documentId);
      return null;
    }
    return draft;
  },

  async discardRecovery(documentId: string): Promise<void> {
    clearRecovery(documentId);
  },
};
