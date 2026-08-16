import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  NotoNastaliqUrdu_400Regular,
} from '@expo-google-fonts/noto-nastaliq-urdu/400Regular';
import { NotoNastaliqUrdu_600SemiBold } from '@expo-google-fonts/noto-nastaliq-urdu/600SemiBold';
import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular';
import { InstrumentSans_500Medium } from '@expo-google-fonts/instrument-sans/500Medium';
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold';
import { InstrumentSans_700Bold } from '@expo-google-fonts/instrument-sans/700Bold';
import { Newsreader_500Medium } from '@expo-google-fonts/newsreader/500Medium';
import { Newsreader_600SemiBold } from '@expo-google-fonts/newsreader/600SemiBold';
import { useFonts } from 'expo-font';

import { DocumentRepository } from './src/data/documents';
import { sortDocuments } from './src/data/documents.shared';
import { EditorScreen } from './src/screens/EditorScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { DocumentRevision, KoshurDocument, RecoveryDraft } from './src/types/document';
import { colors } from './src/theme';

type Route = { name: 'home' } | { name: 'editor'; documentId: string };

export default function App() {
  const [fontsLoaded] = useFonts({
    NotoNastaliq: NotoNastaliqUrdu_400Regular,
    NotoNastaliqSemiBold: NotoNastaliqUrdu_600SemiBold,
    InstrumentSans: InstrumentSans_400Regular,
    InstrumentSansMedium: InstrumentSans_500Medium,
    InstrumentSansSemiBold: InstrumentSans_600SemiBold,
    InstrumentSansBold: InstrumentSans_700Bold,
    NewsreaderMedium: Newsreader_500Medium,
    NewsreaderSemiBold: Newsreader_600SemiBold,
  });
  const [documents, setDocuments] = useState<KoshurDocument[]>([]);
  const [route, setRoute] = useState<Route>({ name: 'home' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    DocumentRepository.list()
      .then(setDocuments)
      .finally(() => setLoading(false));
  }, []);

  const openDocument = useCallback((documentId: string) => {
    setRoute({ name: 'editor', documentId });
  }, []);

  const createDocument = useCallback(async (mode: 'write' | 'speak' = 'write') => {
    const document = await DocumentRepository.create();
    setDocuments((current) => [document, ...current]);
    setRoute({ name: 'editor', documentId: document.id });
    // The editor owns the listening UI; the speech provider can be connected here later.
    void mode;
  }, []);

  const updateDocument = useCallback(async (next: KoshurDocument) => {
    setDocuments((current) =>
      sortDocuments(current.map((document) => (document.id === next.id ? next : document))),
    );
    await DocumentRepository.save(next);
  }, []);

  const renameDocument = useCallback(async (documentId: string, title: string) => {
    const document = documents.find((item) => item.id === documentId);
    if (!document) return;
    await updateDocument({ ...document, title, updatedAt: Date.now() });
  }, [documents, updateDocument]);

  const duplicateDocument = useCallback(async (documentId: string) => {
    const copy = await DocumentRepository.duplicate(documentId);
    setDocuments((current) => sortDocuments([copy, ...current]));
  }, []);

  const toggleFavourite = useCallback(async (documentId: string) => {
    const document = documents.find((item) => item.id === documentId);
    if (!document) return;
    const next = await DocumentRepository.setFavourite(documentId, !document.favourite);
    setDocuments((current) => sortDocuments(current.map((item) => item.id === documentId ? next : item)));
  }, [documents]);

  const deleteDocument = useCallback(async (documentId: string) => {
    const next = await DocumentRepository.softDelete(documentId);
    setDocuments((current) => sortDocuments(current.map((item) => item.id === documentId ? next : item)));
    setRoute({ name: 'home' });
  }, []);

  const restoreDocument = useCallback(async (documentId: string) => {
    const next = await DocumentRepository.restore(documentId);
    setDocuments((current) => sortDocuments(current.map((item) => item.id === documentId ? next : item)));
  }, []);

  const getRevisions = useCallback((documentId: string) => DocumentRepository.revisions(documentId), []);

  const stageRecovery = useCallback((document: KoshurDocument) => DocumentRepository.stageRecovery(document), []);

  const createSnapshot = useCallback((document: KoshurDocument) => DocumentRepository.snapshot(document), []);

  const restoreRevision = useCallback(async (document: KoshurDocument, revision: DocumentRevision) => {
    const next = await DocumentRepository.restoreRevision(document, revision);
    setDocuments((current) => sortDocuments(current.map((item) => item.id === next.id ? next : item)));
    return next;
  }, []);

  const getRecovery = useCallback((documentId: string) => DocumentRepository.recovery(documentId), []);

  const restoreRecovery = useCallback(async (draft: RecoveryDraft) => {
    const next = { ...draft.document, updatedAt: Date.now() };
    await DocumentRepository.save(next);
    await DocumentRepository.discardRecovery(next.id);
    setDocuments((current) => sortDocuments(current.map((item) => item.id === next.id ? next : item)));
    return next;
  }, []);

  const discardRecovery = useCallback((documentId: string) => DocumentRepository.discardRecovery(documentId), []);

  if (!fontsLoaded || loading) {
    return (
      <View style={styles.loading}>
        <View style={styles.loadingMark}>
          <ActivityIndicator color={colors.ivory} />
        </View>
        <StatusBar style="dark" />
      </View>
    );
  }

  const activeDocument =
    route.name === 'editor'
      ? documents.find((document) => document.id === route.documentId)
      : undefined;

  return (
    <View style={styles.app}>
      {activeDocument ? (
        <EditorScreen
          document={activeDocument}
          onBack={() => setRoute({ name: 'home' })}
          onChange={updateDocument}
          onDuplicate={duplicateDocument}
          onToggleFavourite={toggleFavourite}
          onDelete={deleteDocument}
          onGetRevisions={getRevisions}
          onStageRecovery={stageRecovery}
          onSnapshot={createSnapshot}
          onRestoreRevision={restoreRevision}
          onGetRecovery={getRecovery}
          onRestoreRecovery={restoreRecovery}
          onDiscardRecovery={discardRecovery}
        />
      ) : (
        <HomeScreen
          documents={documents}
          onCreate={createDocument}
          onOpen={openDocument}
          onRename={renameDocument}
          onDuplicate={duplicateDocument}
          onToggleFavourite={toggleFavourite}
          onDelete={deleteDocument}
          onRestore={restoreDocument}
        />
      )}
      <StatusBar style={activeDocument ? 'dark' : 'dark'} />
    </View>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: colors.canvas },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.canvas,
  },
  loadingMark: {
    width: 54,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: colors.ink,
  },
});
