import * as Haptics from 'expo-haptics';
import AlertTriangle from 'lucide-react-native/icons/triangle-alert';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import Check from 'lucide-react-native/icons/check';
import Clock3 from 'lucide-react-native/icons/clock-3';
import Copy from 'lucide-react-native/icons/copy';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import Save from 'lucide-react-native/icons/save';
import Share2 from 'lucide-react-native/icons/share-2';
import Star from 'lucide-react-native/icons/star';
import Trash2 from 'lucide-react-native/icons/trash-2';
import X from 'lucide-react-native/icons/x';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import KoshurEditor, { type EditorConformanceReport } from '../editor/KoshurEditor.dom';
import { colors, radius, shadows, spacing } from '../theme';
import { DocumentLayout, DocumentRevision, KoshurDocument, RecoveryDraft } from '../types/document';

type Props = {
  document: KoshurDocument;
  onBack: () => void;
  onChange: (document: KoshurDocument) => Promise<void>;
  onDuplicate: (documentId: string) => Promise<void>;
  onToggleFavourite: (documentId: string) => Promise<void>;
  onDelete: (documentId: string) => Promise<void>;
  onGetRevisions: (documentId: string) => Promise<DocumentRevision[]>;
  onStageRecovery: (document: KoshurDocument) => Promise<void>;
  onSnapshot: (document: KoshurDocument) => Promise<void>;
  onRestoreRevision: (document: KoshurDocument, revision: DocumentRevision) => Promise<KoshurDocument>;
  onGetRecovery: (documentId: string) => Promise<RecoveryDraft | null>;
  onRestoreRecovery: (draft: RecoveryDraft) => Promise<KoshurDocument>;
  onDiscardRecovery: (documentId: string) => Promise<void>;
};

type SaveState = 'saved' | 'saving' | 'error';

function formatRevision(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(timestamp);
}

export function EditorScreen({
  document,
  onBack,
  onChange,
  onDuplicate,
  onToggleFavourite,
  onDelete,
  onGetRevisions,
  onStageRecovery,
  onSnapshot,
  onRestoreRevision,
  onGetRecovery,
  onRestoreRecovery,
  onDiscardRecovery,
}: Props) {
  const { width } = useWindowDimensions();
  const [title, setTitle] = useState(document.title);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [actionsOpen, setActionsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [revisions, setRevisions] = useState<DocumentRevision[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [diagnosticsReport, setDiagnosticsReport] = useState<EditorConformanceReport | null>(null);
  const [diagnosticRequest, setDiagnosticRequest] = useState(0);
  const [recovery, setRecovery] = useState<RecoveryDraft | null>(null);
  const [editorVersion, setEditorVersion] = useState(0);
  const [editorContent, setEditorContent] = useState(document.content);
  const [checkpointSaved, setCheckpointSaved] = useState(false);
  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveIndicatorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestDocument = useRef(document);
  const pendingDocument = useRef<KoshurDocument | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const desktop = width >= 850;

  useEffect(() => {
    latestDocument.current = document;
  }, [document]);

  useEffect(() => {
    let active = true;
    void onGetRecovery(document.id).then((draft) => {
      if (active) setRecovery(draft);
    });
    return () => {
      active = false;
      if (titleTimer.current) clearTimeout(titleTimer.current);
      if (saveIndicatorTimer.current) clearTimeout(saveIndicatorTimer.current);
    };
  }, [document.id, onGetRecovery]);

  const saveDocument = useCallback(async (next: KoshurDocument) => {
    latestDocument.current = next;
    pendingDocument.current = next;
    if (saveIndicatorTimer.current) clearTimeout(saveIndicatorTimer.current);
    saveIndicatorTimer.current = setTimeout(() => {
      if (pendingDocument.current === next) setSaveState('saving');
    }, 700);
    const queuedSave = saveQueue.current
      .catch(() => undefined)
      .then(() => onChange(next));
    saveQueue.current = queuedSave;
    try {
      await queuedSave;
      if (pendingDocument.current === next) {
        if (saveIndicatorTimer.current) clearTimeout(saveIndicatorTimer.current);
        saveIndicatorTimer.current = null;
        pendingDocument.current = null;
        setSaveState('saved');
      }
    } catch {
      if (pendingDocument.current === next) {
        if (saveIndicatorTimer.current) clearTimeout(saveIndicatorTimer.current);
        saveIndicatorTimer.current = null;
        setSaveState('error');
      }
    }
  }, [onChange]);

  const savePatch = useCallback(async (patch: Partial<KoshurDocument>) => {
    const next = {
      ...latestDocument.current,
      ...patch,
      updatedAt: Date.now(),
    };
    await saveDocument(next);
  }, [saveDocument]);

  const stagePatch = useCallback((patch: Partial<KoshurDocument>) => {
    const next = {
      ...latestDocument.current,
      ...patch,
      updatedAt: Date.now(),
    };
    latestDocument.current = next;
    void onStageRecovery(next).catch(() => setSaveState('error'));
  }, [onStageRecovery]);

  const updateTitle = (next: string) => {
    setTitle(next);
    stagePatch({ title: next });
    if (titleTimer.current) clearTimeout(titleTimer.current);
    titleTimer.current = setTimeout(() => void savePatch({ title: next }), 500);
  };

  const flushTitle = useCallback(async () => {
    if (titleTimer.current) {
      clearTimeout(titleTimer.current);
      titleTimer.current = null;
    }
    if (title !== latestDocument.current.title) await savePatch({ title });
  }, [savePatch, title]);

  const updateContent = useCallback(
    async (content: string, preview: string, wordCount: number) => {
      await savePatch({ content, preview, wordCount });
    },
    [savePatch],
  );

  const stageContent = useCallback(
    (content: string, preview: string, wordCount: number) => {
      stagePatch({ content, preview, wordCount });
    },
    [stagePatch],
  );

  const updateLayout = useCallback(
    async (layout: DocumentLayout) => {
      await savePatch({ layout });
    },
    [savePatch],
  );

  const haptic = () => {
    if (process.env.EXPO_OS === 'ios') void Haptics.selectionAsync();
  };

  const openHistory = async () => {
    setActionsOpen(false);
    setHistoryOpen(true);
    setHistoryLoading(true);
    setRevisions(await onGetRevisions(document.id));
    setHistoryLoading(false);
  };

  const restoreRevision = async (revision: DocumentRevision) => {
    const next = await onRestoreRevision(latestDocument.current, revision);
    latestDocument.current = next;
    setTitle(next.title);
    setEditorContent(next.content);
    setEditorVersion((version) => version + 1);
    setHistoryOpen(false);
    setSaveState('saved');
  };

  const restoreRecovery = async () => {
    if (!recovery) return;
    const next = await onRestoreRecovery(recovery);
    latestDocument.current = next;
    setTitle(next.title);
    setEditorContent(next.content);
    setRecovery(null);
    setEditorVersion((version) => version + 1);
    setSaveState('saved');
  };

  const receiveEditorDiagnostics = useCallback(async (report: EditorConformanceReport) => {
    setDiagnosticsReport(report);
  }, []);

  const runEditorDiagnostics = () => {
    setActionsOpen(false);
    setDiagnosticsReport(null);
    setDiagnosticsOpen(true);
    setDiagnosticRequest((request) => request + 1);
  };

  const saveLabel = saveState === 'saved' ? 'Saved on this device' : saveState === 'saving' ? 'Saving locally…' : 'Save failed · tap to retry';

  return (
    <View style={styles.root}>
      <View style={[styles.header, !desktop && styles.headerMobile]}>
        <Pressable
          accessibilityLabel="Back to documents"
          onPress={() => void flushTitle().then(onBack)}
          onPressIn={haptic}
          style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}
        >
          <ArrowLeft size={19} strokeWidth={1.9} color={colors.ink} />
        </Pressable>
        <View style={styles.titleBlock}>
          <TextInput
            accessibilityLabel="Document title"
            value={title}
            onChangeText={updateTitle}
            onBlur={() => void flushTitle()}
            placeholder="Untitled document"
            placeholderTextColor={colors.textMuted}
            style={[styles.titleInput, !desktop && styles.titleInputMobile]}
            selectTextOnFocus={false}
          />
          <Pressable
            accessibilityRole={saveState === 'error' ? 'button' : undefined}
            disabled={saveState !== 'error'}
            onPress={() => pendingDocument.current && void saveDocument(pendingDocument.current)}
            style={styles.saveRow}
          >
            {saveState === 'saved' ? <Check size={11} strokeWidth={2.4} color={colors.positive} /> : saveState === 'error' ? <AlertTriangle size={11} strokeWidth={2.2} color={colors.rose} /> : <View style={styles.saveDotBusy} />}
            <Text style={[styles.saveText, saveState === 'error' && styles.saveTextError]}>{saveLabel}</Text>
          </Pressable>
        </View>
        {desktop && (
          <View style={styles.headerCenter}>
            <Text selectable style={styles.languagePillText}>کأشُر</Text>
            <Text selectable style={styles.languagePillEnglish}>Kashmiri</Text>
          </View>
        )}
        <View style={styles.headerActions}>
          {desktop && (
            <Pressable style={({ pressed }) => [styles.shareButton, pressed && styles.pressed]}>
              <Share2 size={16} strokeWidth={1.8} color={colors.ink} />
              <Text selectable style={styles.shareText}>Share</Text>
            </Pressable>
          )}
          <Pressable accessibilityLabel="More document actions" onPress={() => setActionsOpen(true)} style={({ pressed }) => [styles.headerButton, pressed && styles.pressed]}>
            <Ellipsis size={19} strokeWidth={1.8} color={colors.ink} />
          </Pressable>
        </View>
      </View>

      {recovery && (
        <View style={[styles.recoveryBanner, shadows.card]}>
          <AlertTriangle size={17} strokeWidth={2} color={colors.saffron} />
          <View style={styles.recoveryCopy}>
            <Text style={styles.recoveryTitle}>Recovered local draft</Text>
            <Text style={styles.recoveryBody}>Koshur found writing that did not finish saving.</Text>
          </View>
          <Pressable onPress={() => void onDiscardRecovery(document.id).then(() => setRecovery(null))} style={styles.recoveryTextAction}>
            <Text style={styles.recoveryTextActionLabel}>Dismiss</Text>
          </Pressable>
          <Pressable onPress={() => void restoreRecovery()} style={styles.recoveryPrimaryAction}>
            <Text style={styles.recoveryPrimaryLabel}>Restore</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.editorHost}>
        <KoshurEditor
          key={`${document.id}-${editorVersion}`}
          diagnosticRequest={diagnosticRequest}
          initialContent={editorContent}
          initialLayout={document.layout}
          onConformanceReport={receiveEditorDiagnostics}
          onDocumentChange={updateContent}
          onLayoutChange={updateLayout}
          onRecoveryChange={stageContent}
          dom={{ scrollEnabled: false, style: styles.editorDom }}
        />
      </View>

      <Modal transparent animationType="fade" visible={actionsOpen} onRequestClose={() => setActionsOpen(false)}>
        <EditorSheet title="Document" onClose={() => setActionsOpen(false)}>
          <SheetAction icon={Star} label={document.favourite ? 'Remove from favourites' : 'Add to favourites'} onPress={() => void onToggleFavourite(document.id).then(() => setActionsOpen(false))} />
          <SheetAction icon={Copy} label="Duplicate document" onPress={() => void onDuplicate(document.id).then(() => setActionsOpen(false))} />
          <SheetAction icon={Clock3} label="Version history" onPress={() => void openHistory()} />
          <SheetAction icon={Save} label={checkpointSaved ? 'Checkpoint saved' : 'Save checkpoint'} onPress={() => void onSnapshot(latestDocument.current).then(() => { setCheckpointSaved(true); setTimeout(() => setCheckpointSaved(false), 1800); })} />
          {__DEV__ && <SheetAction icon={Check} label="Run editor diagnostics" onPress={runEditorDiagnostics} />}
          <SheetAction icon={Trash2} destructive label="Move to trash" onPress={() => void onDelete(document.id)} />
        </EditorSheet>
      </Modal>

      <Modal transparent animationType="fade" visible={historyOpen} onRequestClose={() => setHistoryOpen(false)}>
        <EditorSheet title="Version history" onClose={() => setHistoryOpen(false)}>
          <ScrollView style={styles.historyList} showsVerticalScrollIndicator={false}>
            {historyLoading ? (
              <Text style={styles.historyEmpty}>Loading checkpoints…</Text>
            ) : revisions.length === 0 ? (
              <Text style={styles.historyEmpty}>A checkpoint will appear after you start writing.</Text>
            ) : revisions.map((revision) => (
              <View key={revision.id} style={styles.revisionRow}>
                <View style={styles.revisionIcon}><Clock3 size={16} strokeWidth={2} color={colors.ink} /></View>
                <View style={styles.revisionCopy}>
                  <Text numberOfLines={1} style={styles.revisionTitle}>{revision.title}</Text>
                  <Text style={styles.revisionMeta}>{formatRevision(revision.createdAt)} · {revision.wordCount} words</Text>
                  <Text numberOfLines={1} style={styles.revisionPreview}>{revision.preview}</Text>
                </View>
                <Pressable accessibilityLabel={`Restore revision from ${formatRevision(revision.createdAt)}`} onPress={() => void restoreRevision(revision)} style={styles.restoreButton}>
                  <RotateCcw size={15} strokeWidth={2} color={colors.ink} />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        </EditorSheet>
      </Modal>

      {__DEV__ && (
        <Modal transparent animationType="fade" visible={diagnosticsOpen} onRequestClose={() => setDiagnosticsOpen(false)}>
          <EditorSheet title="Editor diagnostics" onClose={() => setDiagnosticsOpen(false)}>
            {!diagnosticsReport ? (
              <Text style={styles.diagnosticsLoading}>Checking the WebView editor…</Text>
            ) : (
              <ScrollView style={styles.diagnosticsList} showsVerticalScrollIndicator={false}>
                <View style={[styles.diagnosticsSummary, diagnosticsReport.passed ? styles.diagnosticsSummaryPass : styles.diagnosticsSummaryFail]}>
                  {diagnosticsReport.passed
                    ? <Check size={18} strokeWidth={2.3} color={colors.positive} />
                    : <AlertTriangle size={18} strokeWidth={2.2} color={colors.rose} />}
                  <View style={styles.diagnosticsSummaryCopy}>
                    <Text style={styles.diagnosticsSummaryTitle}>{diagnosticsReport.passed ? 'All checks passed' : 'Review failed checks'}</Text>
                    <Text style={styles.diagnosticsSummaryMeta}>{diagnosticsReport.hostOS} WebView · {diagnosticsReport.checks.length} checks · {diagnosticsReport.durationMs} ms</Text>
                  </View>
                </View>
                {diagnosticsReport.checks.map((check) => (
                  <View key={check.name} style={styles.diagnosticRow}>
                    <Text
                      accessibilityLabel={check.passed ? 'Passed' : 'Failed'}
                      style={[styles.diagnosticStatus, check.passed ? styles.diagnosticStatusPass : styles.diagnosticStatusFail]}
                    >
                      {check.passed ? '✓' : '×'}
                    </Text>
                    <View style={styles.diagnosticCopy}>
                      <Text style={styles.diagnosticName}>{check.name}</Text>
                      {check.detail && !check.passed ? <Text selectable style={styles.diagnosticDetail}>{check.detail}</Text> : null}
                    </View>
                  </View>
                ))}
              </ScrollView>
            )}
          </EditorSheet>
        </Modal>
      )}
    </View>
  );
}

function EditorSheet({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  return (
    <View style={styles.modalRoot}>
      <Pressable accessibilityLabel="Close sheet" onPress={onClose} style={styles.modalBackdrop} />
      <View style={[styles.sheet, shadows.floating]}>
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>{title}</Text>
          <Pressable accessibilityLabel="Close" onPress={onClose} style={styles.sheetClose}>
            <X size={18} strokeWidth={2} color={colors.textMuted} />
          </Pressable>
        </View>
        <View style={styles.sheetBody}>{children}</View>
      </View>
    </View>
  );
}

function SheetAction({ icon: Icon, label, destructive = false, onPress }: { icon: typeof Star; label: string; destructive?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.sheetAction, pressed && styles.sheetActionPressed]}>
      <Icon size={18} strokeWidth={2} color={destructive ? colors.rose : colors.ink} />
      <Text style={[styles.sheetActionLabel, destructive && styles.destructiveLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', alignSelf: 'stretch', backgroundColor: colors.background },
  header: { height: 76, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xl, gap: spacing.md, backgroundColor: colors.background, zIndex: 5 },
  headerMobile: { height: process.env.EXPO_OS === 'ios' ? 98 : 76, paddingTop: process.env.EXPO_OS === 'ios' ? 22 : 0, paddingHorizontal: spacing.md, gap: spacing.sm },
  headerButton: { width: 44, height: 44, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card, ...shadows.card },
  pressed: { opacity: 0.62 },
  titleBlock: { minWidth: 180 },
  titleInput: { color: colors.text, fontFamily: 'InstrumentSansSemiBold', fontSize: 16, lineHeight: 20, padding: 0, minWidth: 230, outlineStyle: 'none' } as any,
  titleInputMobile: { minWidth: 118, maxWidth: 176, fontSize: 15 },
  saveRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  saveDotBusy: { width: 7, height: 7, borderRadius: radius.full, backgroundColor: colors.saffron },
  saveText: { color: colors.textMuted, fontFamily: 'InstrumentSans', fontSize: 10 },
  saveTextError: { color: colors.rose },
  headerCenter: { position: 'absolute', left: '50%', transform: [{ translateX: -55 }], height: 38, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.full, backgroundColor: colors.card },
  languagePillText: { fontFamily: 'NotoNastaliqSemiBold', color: colors.ink, fontSize: 13, lineHeight: 24, writingDirection: 'rtl' },
  languagePillEnglish: { color: colors.textMuted, fontFamily: 'InstrumentSansMedium', fontSize: 11 },
  headerActions: { marginLeft: 'auto', flexDirection: 'row', gap: spacing.sm },
  shareButton: { height: 44, borderRadius: radius.full, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.card, ...shadows.card },
  shareText: { color: colors.ink, fontFamily: 'InstrumentSansSemiBold', fontSize: 13 },
  editorHost: { flex: 1, width: '100%', alignSelf: 'stretch', overflow: 'hidden' },
  editorDom: { flex: 1, width: '100%', alignSelf: 'stretch' },
  recoveryBanner: { zIndex: 8, marginHorizontal: spacing.md, marginBottom: spacing.sm, minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.sm, backgroundColor: colors.cardWarm },
  recoveryCopy: { flex: 1 },
  recoveryTitle: { color: colors.text, fontFamily: 'InstrumentSansSemiBold', fontSize: 12 },
  recoveryBody: { marginTop: 2, color: colors.textMuted, fontFamily: 'InstrumentSans', fontSize: 10 },
  recoveryTextAction: { padding: spacing.sm },
  recoveryTextActionLabel: { color: colors.textMuted, fontFamily: 'InstrumentSansSemiBold', fontSize: 11 },
  recoveryPrimaryAction: { height: 34, paddingHorizontal: spacing.md, justifyContent: 'center', borderRadius: radius.full, backgroundColor: colors.ink },
  recoveryPrimaryLabel: { color: colors.white, fontFamily: 'InstrumentSansSemiBold', fontSize: 11 },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(15,24,21,.28)' },
  sheet: { width: '100%', maxWidth: 540, maxHeight: '78%', alignSelf: 'center', padding: spacing.xl, paddingBottom: process.env.EXPO_OS === 'ios' ? 36 : spacing.xl, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, backgroundColor: colors.card },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.line },
  sheetTitle: { color: colors.text, fontFamily: 'InstrumentSansBold', fontSize: 18 },
  sheetClose: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: colors.fill },
  sheetBody: { paddingTop: spacing.sm },
  sheetAction: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.sm },
  sheetActionPressed: { backgroundColor: colors.fill },
  sheetActionLabel: { color: colors.text, fontFamily: 'InstrumentSansMedium', fontSize: 15 },
  destructiveLabel: { color: colors.rose },
  historyList: { maxHeight: 430 },
  historyEmpty: { paddingVertical: spacing.xl, color: colors.textMuted, fontFamily: 'InstrumentSans', fontSize: 13, textAlign: 'center' },
  diagnosticsLoading: { paddingVertical: spacing.xxl, color: colors.textMuted, fontFamily: 'InstrumentSans', fontSize: 13, textAlign: 'center' },
  diagnosticsList: { maxHeight: 470 },
  diagnosticsSummary: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.sm },
  diagnosticsSummaryPass: { backgroundColor: colors.accentBg },
  diagnosticsSummaryFail: { backgroundColor: colors.cardWarm },
  diagnosticsSummaryCopy: { flex: 1 },
  diagnosticsSummaryTitle: { color: colors.text, fontFamily: 'InstrumentSansSemiBold', fontSize: 13 },
  diagnosticsSummaryMeta: { marginTop: 2, color: colors.textMuted, fontFamily: 'InstrumentSans', fontSize: 10 },
  diagnosticRow: { minHeight: 46, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.line },
  diagnosticStatus: { width: 16, marginTop: 1, fontFamily: 'InstrumentSansBold', fontSize: 12, textAlign: 'center' },
  diagnosticStatusPass: { color: colors.positive },
  diagnosticStatusFail: { color: colors.rose },
  diagnosticCopy: { flex: 1 },
  diagnosticName: { color: colors.text, fontFamily: 'InstrumentSansMedium', fontSize: 11 },
  diagnosticDetail: { marginTop: 3, color: colors.rose, fontFamily: 'InstrumentSans', fontSize: 9 },
  revisionRow: { minHeight: 82, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.line },
  revisionIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.accentBg },
  revisionCopy: { flex: 1, minWidth: 0 },
  revisionTitle: { color: colors.text, fontFamily: 'InstrumentSansSemiBold', fontSize: 13 },
  revisionMeta: { marginTop: 2, color: colors.textFaint, fontFamily: 'InstrumentSans', fontSize: 10 },
  revisionPreview: { marginTop: 3, color: colors.ink, fontFamily: 'NotoNastaliq', fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
  restoreButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: colors.fill },
});
