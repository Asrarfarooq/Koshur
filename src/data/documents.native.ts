import * as SQLite from 'expo-sqlite';

import { DocumentLayout, DocumentRevision, KoshurDocument, migrateDocumentLayout, RecoveryDraft, RevisionReason } from '../types/document';
import {
  createBlankDocument,
  createRevision,
  duplicateDocument,
  migrateDocument,
  seeds,
} from './documents.shared';

type DocumentRow = Omit<KoshurDocument, 'favourite' | 'layout'> & {
  favourite: number;
  layout: string | null;
};

const SNAPSHOT_INTERVAL = 60_000;
const MAX_REVISIONS_PER_DOCUMENT = 24;
let database: SQLite.SQLiteDatabase | null = null;

function fromRow(row: DocumentRow): KoshurDocument {
  let layout: Partial<DocumentLayout> | null = null;
  try {
    layout = row.layout ? JSON.parse(row.layout) : null;
  } catch {
    layout = null;
  }
  return migrateDocument({ ...row, favourite: Boolean(row.favourite), layout });
}

async function migrateDatabase(db: SQLite.SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY NOT NULL,
      schemaVersion INTEGER NOT NULL DEFAULT 2,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      preview TEXT NOT NULL,
      wordCount INTEGER NOT NULL,
      favourite INTEGER NOT NULL DEFAULT 0,
      deletedAt INTEGER,
      layout TEXT,
      createdAt INTEGER NOT NULL,
      updatedAt INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS revisions (
      id TEXT PRIMARY KEY NOT NULL,
      documentId TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      preview TEXT NOT NULL,
      wordCount INTEGER NOT NULL,
      createdAt INTEGER NOT NULL,
      reason TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS revisions_document_created
      ON revisions(documentId, createdAt DESC);
    CREATE TABLE IF NOT EXISTS recovery_drafts (
      documentId TEXT PRIMARY KEY NOT NULL,
      document TEXT NOT NULL,
      createdAt INTEGER NOT NULL
    );
  `);

  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(documents)');
  const names = new Set(columns.map((column) => column.name));
  if (!names.has('schemaVersion')) {
    await db.execAsync('ALTER TABLE documents ADD COLUMN schemaVersion INTEGER NOT NULL DEFAULT 2;');
  }
  if (!names.has('favourite')) {
    await db.execAsync('ALTER TABLE documents ADD COLUMN favourite INTEGER NOT NULL DEFAULT 0;');
  }
  if (!names.has('deletedAt')) {
    await db.execAsync('ALTER TABLE documents ADD COLUMN deletedAt INTEGER;');
  }
  if (!names.has('layout')) {
    await db.execAsync('ALTER TABLE documents ADD COLUMN layout TEXT;');
  }
  await db.execAsync('PRAGMA user_version = 3;');
}

async function getDatabase() {
  if (database) return database;
  database = await SQLite.openDatabaseAsync('koshur.db');
  await migrateDatabase(database);
  return database;
}

async function writeDocument(db: SQLite.SQLiteDatabase, document: KoshurDocument) {
  await db.runAsync(
    `INSERT OR REPLACE INTO documents
      (id, schemaVersion, title, content, preview, wordCount, favourite, deletedAt, layout, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    document.id,
    document.schemaVersion,
    document.title,
    document.content,
    document.preview,
    document.wordCount,
    document.favourite ? 1 : 0,
    document.deletedAt,
    JSON.stringify(document.layout),
    document.createdAt,
    document.updatedAt,
  );
}

async function appendRevision(
  db: SQLite.SQLiteDatabase,
  document: KoshurDocument,
  reason: RevisionReason,
  force = false,
) {
  const latest = await db.getFirstAsync<DocumentRevision>(
    'SELECT * FROM revisions WHERE documentId = ? ORDER BY createdAt DESC LIMIT 1',
    document.id,
  );
  const changed = latest?.content !== document.content || latest?.title !== document.title;
  if (!force && (!changed || (latest && Date.now() - latest.createdAt < SNAPSHOT_INTERVAL))) return;

  const revision = createRevision(document, reason);
  await db.runAsync(
    `INSERT INTO revisions
      (id, documentId, title, content, preview, wordCount, createdAt, reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    revision.id,
    revision.documentId,
    revision.title,
    revision.content,
    revision.preview,
    revision.wordCount,
    revision.createdAt,
    revision.reason,
  );
  await db.runAsync(
    `DELETE FROM revisions WHERE documentId = ? AND id NOT IN (
      SELECT id FROM revisions WHERE documentId = ? ORDER BY createdAt DESC LIMIT ?
    )`,
    document.id,
    document.id,
    MAX_REVISIONS_PER_DOCUMENT,
  );
}

export const DocumentRepository = {
  async list(): Promise<KoshurDocument[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<DocumentRow>('SELECT * FROM documents ORDER BY updatedAt DESC');
    if (rows.length > 0) {
      const migrated = rows.map(fromRow);
      for (let index = 0; index < rows.length; index += 1) {
        const comparableRow = {
          ...rows[index],
          favourite: Boolean(rows[index].favourite),
          layout: migrateDocumentLayout(migrated[index].layout),
        };
        if (JSON.stringify(migrated[index]) !== JSON.stringify(comparableRow)) {
          await writeDocument(db, migrated[index]);
        }
      }
      return migrated;
    }

    for (const document of seeds) await writeDocument(db, document);
    return seeds;
  },

  async create(): Promise<KoshurDocument> {
    const document = createBlankDocument();
    await this.save(document);
    return document;
  },

  async save(document: KoshurDocument): Promise<void> {
    const db = await getDatabase();
    const nextDocument = migrateDocument(document);
    const previousRow = await db.getFirstAsync<DocumentRow>('SELECT * FROM documents WHERE id = ?', nextDocument.id);
    const previous = previousRow ? fromRow(previousRow) : null;

    await db.runAsync(
      'INSERT OR REPLACE INTO recovery_drafts (documentId, document, createdAt) VALUES (?, ?, ?)',
      nextDocument.id,
      JSON.stringify(nextDocument),
      Date.now(),
    );

    await db.withTransactionAsync(async () => {
      await writeDocument(db, nextDocument);
      if (!previous || previous.content !== nextDocument.content || previous.title !== nextDocument.title) {
        await appendRevision(db, nextDocument, 'autosave');
      }
      await db.runAsync(
        'DELETE FROM recovery_drafts WHERE documentId = ? AND document = ?',
        nextDocument.id,
        JSON.stringify(nextDocument),
      );
    });
  },

  async stageRecovery(document: KoshurDocument): Promise<void> {
    const db = await getDatabase();
    const nextDocument = migrateDocument(document);
    await db.runAsync(
      'INSERT OR REPLACE INTO recovery_drafts (documentId, document, createdAt) VALUES (?, ?, ?)',
      nextDocument.id,
      JSON.stringify(nextDocument),
      Date.now(),
    );
  },

  async duplicate(documentId: string): Promise<KoshurDocument> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<DocumentRow>('SELECT * FROM documents WHERE id = ?', documentId);
    if (!row) throw new Error('Document not found');
    const copy = duplicateDocument(fromRow(row));
    await this.save(copy);
    await appendRevision(db, copy, 'manual', true);
    return copy;
  },

  async setFavourite(documentId: string, favourite: boolean): Promise<KoshurDocument> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<DocumentRow>('SELECT * FROM documents WHERE id = ?', documentId);
    if (!row) throw new Error('Document not found');
    const next = { ...fromRow(row), favourite, updatedAt: Date.now() };
    await this.save(next);
    return next;
  },

  async softDelete(documentId: string): Promise<KoshurDocument> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<DocumentRow>('SELECT * FROM documents WHERE id = ?', documentId);
    if (!row) throw new Error('Document not found');
    const document = fromRow(row);
    await appendRevision(db, document, 'manual', true);
    const timestamp = Date.now();
    const next = { ...document, deletedAt: timestamp, updatedAt: timestamp };
    await this.save(next);
    return next;
  },

  async restore(documentId: string): Promise<KoshurDocument> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<DocumentRow>('SELECT * FROM documents WHERE id = ?', documentId);
    if (!row) throw new Error('Document not found');
    const next = { ...fromRow(row), deletedAt: null, updatedAt: Date.now() };
    await this.save(next);
    return next;
  },

  async revisions(documentId: string): Promise<DocumentRevision[]> {
    const db = await getDatabase();
    return db.getAllAsync<DocumentRevision>(
      'SELECT * FROM revisions WHERE documentId = ? ORDER BY createdAt DESC',
      documentId,
    );
  },

  async snapshot(document: KoshurDocument): Promise<void> {
    const db = await getDatabase();
    await appendRevision(db, document, 'manual', true);
  },

  async restoreRevision(document: KoshurDocument, revision: DocumentRevision): Promise<KoshurDocument> {
    const db = await getDatabase();
    await appendRevision(db, document, 'restore', true);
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
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ document: string; createdAt: number }>(
      'SELECT document, createdAt FROM recovery_drafts WHERE documentId = ?',
      documentId,
    );
    if (!row) return null;
    const draft = migrateDocument(JSON.parse(row.document));
    const currentRow = await db.getFirstAsync<DocumentRow>('SELECT * FROM documents WHERE id = ?', documentId);
    const current = currentRow ? fromRow(currentRow) : null;
    if (
      current
      && current.content === draft.content
      && current.title === draft.title
      && JSON.stringify(current.layout) === JSON.stringify(draft.layout)
    ) {
      await db.runAsync('DELETE FROM recovery_drafts WHERE documentId = ?', documentId);
      return null;
    }
    return { documentId, document: draft, createdAt: row.createdAt };
  },

  async discardRecovery(documentId: string): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM recovery_drafts WHERE documentId = ?', documentId);
  },
};
