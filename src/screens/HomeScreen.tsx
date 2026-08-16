import * as Haptics from 'expo-haptics';
import BookOpenText from 'lucide-react-native/icons/book-open-text';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Clock3 from 'lucide-react-native/icons/clock-3';
import Copy from 'lucide-react-native/icons/copy';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import FilePlus from 'lucide-react-native/icons/file-plus';
import Library from 'lucide-react-native/icons/library';
import Mic from 'lucide-react-native/icons/mic';
import PenLine from 'lucide-react-native/icons/pen-line';
import Pencil from 'lucide-react-native/icons/pencil';
import Plus from 'lucide-react-native/icons/plus';
import RotateCcw from 'lucide-react-native/icons/rotate-ccw';
import Search from 'lucide-react-native/icons/search';
import Settings2 from 'lucide-react-native/icons/settings-2';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import Star from 'lucide-react-native/icons/star';
import Trash2 from 'lucide-react-native/icons/trash-2';
import X from 'lucide-react-native/icons/x';
import { useMemo, useState } from 'react';
import type { LucideIcon } from 'lucide-react-native';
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

import { BrandMark } from '../components/BrandMark';
import { DocumentSort, searchDocuments, sortDocumentsBy } from '../data/documents.shared';
import { colors, radius, shadows, spacing } from '../theme';
import { KoshurDocument } from '../types/document';

type Props = {
  documents: KoshurDocument[];
  onCreate: (mode: 'write' | 'speak') => void;
  onOpen: (id: string) => void;
  onRename: (id: string, title: string) => Promise<void>;
  onDuplicate: (id: string) => Promise<void>;
  onToggleFavourite: (id: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onRestore: (id: string) => Promise<void>;
};

type LibraryScope = 'all' | 'favourites' | 'trash';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return 'Good evening';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDate(timestamp: number) {
  const elapsed = Date.now() - timestamp;
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'Yesterday' : `${days} days ago`;
}

export function HomeScreen({
  documents,
  onCreate,
  onOpen,
  onRename,
  onDuplicate,
  onToggleFavourite,
  onDelete,
  onRestore,
}: Props) {
  const { width } = useWindowDimensions();
  const desktop = width >= 860;
  const cardWidth = desktop ? undefined : Math.min(width - 72, 360);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<LibraryScope>('all');
  const [sort, setSort] = useState<DocumentSort>('updated');
  const [sortOpen, setSortOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<KoshurDocument | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [renameTitle, setRenameTitle] = useState('');

  const visibleDocuments = useMemo(() => {
    const scoped = documents.filter((document) => {
      if (scope === 'trash') return document.deletedAt !== null;
      if (document.deletedAt !== null) return false;
      if (scope === 'favourites') return document.favourite;
      return true;
    });
    return sortDocumentsBy(searchDocuments(scoped, query), sort);
  }, [documents, query, scope, sort]);

  const activeCount = documents.filter((document) => document.deletedAt === null).length;
  const favouriteCount = documents.filter((document) => document.deletedAt === null && document.favourite).length;
  const trashCount = documents.filter((document) => document.deletedAt !== null).length;

  const closeDocumentSheet = () => {
    setSelectedDocument(null);
    setRenaming(false);
    setRenameTitle('');
  };

  const openDocumentSheet = (document: KoshurDocument) => {
    setSelectedDocument(document);
    setRenameTitle(document.title);
  };

  const act = (callback: () => void) => {
    if (process.env.EXPO_OS === 'ios') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    callback();
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scroll}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          desktop ? styles.contentDesktop : styles.contentMobile,
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topbar}>
          <BrandMark />
          <View style={styles.topbarActions}>
            {desktop && (
              <View style={styles.searchBox}>
                <Search size={18} strokeWidth={2} color={colors.textMuted} />
                <TextInput
                  accessibilityLabel="Search documents"
                  placeholder="Search documents"
                  placeholderTextColor={colors.textFaint}
                  value={query}
                  onChangeText={setQuery}
                  style={styles.searchInput}
                />
                <Text selectable style={styles.shortcut}>⌘K</Text>
              </View>
            )}
            <Pressable accessibilityLabel="Preferences" style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
              <Settings2 size={19} strokeWidth={2} color={colors.text} />
            </Pressable>
          </View>
        </View>

        <View style={styles.introRow}>
          <View style={styles.introCopy}>
            <Text selectable style={[styles.largeTitle, !desktop && styles.largeTitleMobile]}>
              {greeting()}
            </Text>
            <Text selectable style={styles.introSubtitle}>
              Your Kashmiri writing space is ready.
            </Text>
          </View>
          {desktop && (
            <PrimaryButton label="New document" icon={Plus} onPress={() => act(() => onCreate('write'))} />
          )}
        </View>

        <SectionHeader title="Begin" subtitle="Choose how the first words arrive" />

        <ScrollView
          horizontal={!desktop}
          showsHorizontalScrollIndicator={false}
          style={!desktop ? styles.carouselBleed : undefined}
          contentContainerStyle={[
            styles.createRow,
            !desktop && styles.createRowMobile,
          ]}
          snapToInterval={!desktop && cardWidth ? cardWidth + spacing.md : undefined}
          decelerationRate="fast"
        >
          <CreateCard
            width={cardWidth}
            eyebrow="WRITE"
            title="A quiet page for your next thought."
            body="Start with a clean document. The Kashmiri keyboard and Nastaliq page are already set."
            icon={PenLine}
            action="Start writing"
            onPress={() => act(() => onCreate('write'))}
          >
            <Text selectable style={styles.heroScript}>کأشُر</Text>
          </CreateCard>
          <CreateCard
            width={cardWidth}
            dark
            eyebrow="DICTATE"
            title="Speak while the thought is still yours."
            body="Capture Kashmiri speech, then shape the transcript on the same focused page."
            icon={Mic}
            action="Start speaking"
            onPress={() => act(() => onCreate('speak'))}
          >
            <View style={styles.voiceMark}>
              {[16, 30, 44, 28, 12].map((height, index) => (
                <View key={`${height}-${index}`} style={[styles.voiceBar, { height }]} />
              ))}
            </View>
          </CreateCard>
        </ScrollView>

        <View style={styles.sectionWithAction}>
          <SectionHeader
            title={scope === 'trash' ? 'Recently deleted' : scope === 'favourites' ? 'Favourites' : 'Your documents'}
            subtitle={scope === 'trash' ? 'Restore a document whenever you need it' : 'Saved automatically on this device'}
            compact
          />
          <Pressable
            accessibilityLabel="Sort documents"
            onPress={() => setSortOpen(true)}
            style={({ pressed }) => [styles.sortButton, pressed && styles.pressed]}
          >
            <SlidersHorizontal size={15} strokeWidth={2} color={colors.textMuted} />
            <Text selectable style={styles.sortButtonText}>
              {sort === 'updated' ? 'Last edited' : sort === 'created' ? 'Created' : 'Title'}
            </Text>
          </Pressable>
        </View>

        {!desktop && (
          <View style={styles.mobileSearchBox}>
            <Search size={18} strokeWidth={2} color={colors.textMuted} />
            <TextInput
              accessibilityLabel="Search documents"
              placeholder="Search title or text"
              placeholderTextColor={colors.textFaint}
              value={query}
              onChangeText={setQuery}
              style={styles.searchInput}
            />
            {query.length > 0 && (
              <Pressable accessibilityLabel="Clear search" onPress={() => setQuery('')}>
                <X size={17} strokeWidth={2} color={colors.textMuted} />
              </Pressable>
            )}
          </View>
        )}

        <View style={styles.scopeTabs} accessibilityRole="tablist">
          <ScopeTab label="All" count={activeCount} active={scope === 'all'} onPress={() => setScope('all')} />
          <ScopeTab label="Favourites" count={favouriteCount} active={scope === 'favourites'} onPress={() => setScope('favourites')} />
          <ScopeTab label="Trash" count={trashCount} active={scope === 'trash'} onPress={() => setScope('trash')} />
        </View>

        <View style={[styles.documentSurface, shadows.card]}>
          {visibleDocuments.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <FilePlus size={24} strokeWidth={1.9} color={colors.ink} />
              </View>
              <Text selectable style={styles.emptyTitle}>
                {query ? 'No matching documents' : scope === 'trash' ? 'Trash is empty' : scope === 'favourites' ? 'No favourites yet' : 'Your first page starts here'}
              </Text>
              <Text selectable style={styles.emptyBody}>
                {query ? 'Try a different title or Kashmiri phrase.' : scope === 'trash' ? 'Deleted documents will remain recoverable here.' : scope === 'favourites' ? 'Mark important writing with a star.' : 'Create a document and it will stay available offline.'}
              </Text>
              {!query && scope === 'all' && (
                <Pressable onPress={() => act(() => onCreate('write'))} style={styles.emptyAction}>
                  <Text selectable style={styles.emptyActionText}>Create document</Text>
                </Pressable>
              )}
            </View>
          ) : (
            visibleDocuments.map((document, index) => (
              <DocumentRow
                key={document.id}
                document={document}
                index={index}
                last={index === visibleDocuments.length - 1}
                trashed={scope === 'trash'}
                onPress={() => act(() => scope === 'trash' ? openDocumentSheet(document) : onOpen(document.id))}
                onFavourite={() => void onToggleFavourite(document.id)}
                onMore={() => openDocumentSheet(document)}
              />
            ))
          )}
        </View>

        <View style={[styles.languageCard, desktop && styles.languageCardDesktop]}>
          <View style={styles.languageGlyphBed}>
            <Text selectable style={styles.languageGlyph}>ؠ</Text>
          </View>
          <View style={styles.languageCopy}>
            <Text selectable style={styles.languageTitle}>Made for Kashmiri</Text>
            <Text selectable style={styles.languageBody}>
              Unicode-correct input, careful Nastaliq typography, and writing that works offline.
            </Text>
          </View>
          <Text selectable style={styles.languageName}>کأشُر</Text>
        </View>
      </ScrollView>

      {!desktop && (
        <View style={[styles.floatingNav, shadows.floating]}>
          <TabButton icon={Library} label="Library" active />
          <TabButton icon={Mic} label="Dictate" onPress={() => act(() => onCreate('speak'))} />
          <TabButton icon={Plus} label="New" onPress={() => act(() => onCreate('write'))} />
        </View>
      )}

      <Modal transparent animationType="fade" visible={sortOpen} onRequestClose={() => setSortOpen(false)}>
        <ActionSheet onClose={() => setSortOpen(false)} title="Sort documents">
          <SheetAction label="Last edited" active={sort === 'updated'} onPress={() => { setSort('updated'); setSortOpen(false); }} />
          <SheetAction label="Date created" active={sort === 'created'} onPress={() => { setSort('created'); setSortOpen(false); }} />
          <SheetAction label="Title" active={sort === 'title'} onPress={() => { setSort('title'); setSortOpen(false); }} />
        </ActionSheet>
      </Modal>

      <Modal transparent animationType="fade" visible={selectedDocument !== null} onRequestClose={closeDocumentSheet}>
        <ActionSheet onClose={closeDocumentSheet} title={selectedDocument?.title ?? 'Document actions'}>
          {renaming && selectedDocument ? (
            <View style={styles.renameForm}>
              <Text style={styles.renameLabel}>Document name</Text>
              <TextInput
                accessibilityLabel="Document name"
                autoFocus
                value={renameTitle}
                onChangeText={setRenameTitle}
                onSubmitEditing={() => {
                  const next = renameTitle.trim();
                  if (!next) return;
                  void onRename(selectedDocument.id, next).then(closeDocumentSheet);
                }}
                style={styles.renameInput}
              />
              <Pressable
                accessibilityRole="button"
                disabled={!renameTitle.trim()}
                onPress={() => void onRename(selectedDocument.id, renameTitle.trim()).then(closeDocumentSheet)}
                style={({ pressed }) => [styles.renameSave, pressed && styles.pressed, !renameTitle.trim() && styles.disabled]}
              >
                <Text style={styles.renameSaveText}>Save name</Text>
              </Pressable>
            </View>
          ) : selectedDocument?.deletedAt ? (
            <SheetAction icon={RotateCcw} label="Restore document" onPress={() => void onRestore(selectedDocument.id).then(closeDocumentSheet)} />
          ) : selectedDocument ? (
            <>
              <SheetAction icon={Pencil} label="Rename" onPress={() => setRenaming(true)} />
              <SheetAction icon={Star} label={selectedDocument.favourite ? 'Remove from favourites' : 'Add to favourites'} onPress={() => void onToggleFavourite(selectedDocument.id).then(closeDocumentSheet)} />
              <SheetAction icon={Copy} label="Duplicate" onPress={() => void onDuplicate(selectedDocument.id).then(closeDocumentSheet)} />
              <SheetAction icon={Trash2} label="Move to trash" destructive onPress={() => void onDelete(selectedDocument.id).then(closeDocumentSheet)} />
            </>
          ) : null}
        </ActionSheet>
      </Modal>
    </View>
  );
}

function SectionHeader({ title, subtitle, compact = false }: { title: string; subtitle: string; compact?: boolean }) {
  return (
    <View style={[styles.sectionHeader, compact && styles.sectionHeaderCompact]}>
      <Text selectable style={styles.sectionTitle}>{title}</Text>
      <Text selectable style={styles.sectionSubtitle}>{subtitle}</Text>
    </View>
  );
}

function PrimaryButton({ label, icon: Icon, onPress }: { label: string; icon: LucideIcon; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryPressed]}>
      <Icon size={20} strokeWidth={2.2} color={colors.inverseLabel} />
      <Text selectable style={styles.primaryLabel}>{label}</Text>
    </Pressable>
  );
}

function CreateCard({
  children,
  width,
  dark = false,
  eyebrow,
  title,
  body,
  icon: Icon,
  action,
  onPress,
}: {
  children: React.ReactNode;
  width?: number;
  dark?: boolean;
  eyebrow: string;
  title: string;
  body: string;
  icon: LucideIcon;
  action: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.createCard,
        width ? { width } : styles.createCardDesktop,
        dark && styles.createCardDark,
        pressed && styles.createCardPressed,
      ]}
    >
      <View style={styles.createCardTop}>
        <Text selectable style={[styles.cardEyebrow, dark && styles.cardTextMutedDark]}>{eyebrow}</Text>
        <View style={[styles.cardIconBed, dark && styles.cardIconBedDark]}>
          <Icon size={20} strokeWidth={2.1} color={dark ? colors.white : colors.ink} />
        </View>
      </View>
      <View style={styles.cardArtwork}>{children}</View>
      <Text selectable style={[styles.createTitle, dark && styles.cardTextDark]}>{title}</Text>
      <Text selectable style={[styles.createBody, dark && styles.cardTextMutedDark]}>{body}</Text>
      <View style={[styles.cardAction, dark && styles.cardActionDark]}>
        <Text selectable style={[styles.cardActionText, dark && styles.cardActionTextDark]}>{action}</Text>
        <ChevronRight size={17} strokeWidth={2.2} color={dark ? colors.ink : colors.white} />
      </View>
    </Pressable>
  );
}

function DocumentRow({
  document,
  index,
  last,
  trashed,
  onPress,
  onFavourite,
  onMore,
}: {
  document: KoshurDocument;
  index: number;
  last: boolean;
  trashed: boolean;
  onPress: () => void;
  onFavourite: () => void;
  onMore: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.documentRow, !last && styles.documentRowBorder, pressed && styles.documentRowPressed]}>
      <View style={[styles.documentPreview, index % 2 === 1 && styles.documentPreviewWarm]}>
        <BookOpenText size={18} strokeWidth={1.9} color={colors.ink} />
      </View>
      <View style={styles.documentCopy}>
        <View style={styles.documentTitleRow}>
          <Text selectable numberOfLines={1} style={styles.documentTitle}>{document.title}</Text>
          {document.favourite && !trashed && <Star size={13} fill={colors.saffron} strokeWidth={1.8} color={colors.saffron} />}
        </View>
        <View style={styles.documentMeta}>
          <Clock3 size={12} strokeWidth={2} color={colors.textFaint} />
          <Text selectable style={styles.documentMetaText}>{formatDate(document.updatedAt)} · {document.wordCount} words</Text>
        </View>
        <Text selectable numberOfLines={1} style={styles.documentScript}>{document.preview}</Text>
      </View>
      <View style={styles.documentActions}>
        {!trashed && (
          <Pressable
            accessibilityLabel={document.favourite ? 'Remove from favourites' : 'Add to favourites'}
            hitSlop={8}
            onPress={(event) => { event.stopPropagation(); onFavourite(); }}
            style={({ pressed }) => [styles.rowAction, pressed && styles.pressed]}
          >
            <Star size={17} fill={document.favourite ? colors.saffron : 'transparent'} strokeWidth={1.9} color={document.favourite ? colors.saffron : colors.textFaint} />
          </Pressable>
        )}
        <Pressable
          accessibilityLabel="Document actions"
          hitSlop={8}
          onPress={(event) => { event.stopPropagation(); onMore(); }}
          style={({ pressed }) => [styles.rowAction, pressed && styles.pressed]}
        >
          <Ellipsis size={18} strokeWidth={2} color={colors.textMuted} />
        </Pressable>
      </View>
    </Pressable>
  );
}

function ScopeTab({ label, count, active, onPress }: { label: string; count: number; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.scopeTab, active && styles.scopeTabActive, pressed && styles.pressed]}
    >
      <Text style={[styles.scopeTabText, active && styles.scopeTabTextActive]}>{label}</Text>
      <Text style={[styles.scopeCount, active && styles.scopeCountActive]}>{count}</Text>
    </Pressable>
  );
}

function ActionSheet({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  return (
    <View style={styles.modalRoot}>
      <Pressable accessibilityLabel="Close sheet" onPress={onClose} style={styles.modalBackdrop} />
      <View style={[styles.sheet, shadows.floating]}>
        <View style={styles.sheetHeader}>
          <Text numberOfLines={1} style={styles.sheetTitle}>{title}</Text>
          <Pressable accessibilityLabel="Close" onPress={onClose} style={styles.sheetClose}>
            <X size={18} strokeWidth={2} color={colors.textMuted} />
          </Pressable>
        </View>
        <View style={styles.sheetActions}>{children}</View>
      </View>
    </View>
  );
}

function SheetAction({
  label,
  icon: Icon,
  active = false,
  destructive = false,
  onPress,
}: {
  label: string;
  icon?: LucideIcon;
  active?: boolean;
  destructive?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.sheetAction, pressed && styles.documentRowPressed]}>
      {Icon && <Icon size={18} strokeWidth={2} color={destructive ? colors.rose : colors.ink} />}
      <Text style={[styles.sheetActionText, destructive && styles.destructiveText]}>{label}</Text>
      {active && <View style={styles.activeDot} />}
    </Pressable>
  );
}

function TabButton({ icon: Icon, label, active = false, onPress }: { icon: LucideIcon; label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.tabButton, active && styles.tabButtonActive]}>
      <Icon size={20} strokeWidth={active ? 2.4 : 2} color={active ? colors.text : colors.textMuted} />
      <Text selectable style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { width: '100%', alignSelf: 'center' },
  contentMobile: { paddingTop: spacing.xl, paddingHorizontal: spacing.xl, paddingBottom: 144 },
  contentDesktop: { maxWidth: 1180, paddingTop: spacing.xxxl, paddingHorizontal: spacing.xxxl, paddingBottom: spacing.huge },
  topbar: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topbarActions: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  searchBox: { width: 272, height: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: colors.card },
  searchInput: { flex: 1, padding: 0, color: colors.text, fontFamily: 'InstrumentSans', fontSize: 14, outlineStyle: 'none' } as any,
  mobileSearchBox: { height: 46, marginBottom: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: colors.card },
  shortcut: { color: colors.textFaint, fontFamily: 'InstrumentSansMedium', fontSize: 11 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: colors.card },
  pressed: { opacity: 0.65 },
  introRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: spacing.huge },
  introCopy: { flexShrink: 1 },
  largeTitle: { color: colors.text, fontFamily: 'InstrumentSansBold', fontSize: 40, lineHeight: 44, letterSpacing: -1.25 },
  largeTitleMobile: { fontSize: 34, lineHeight: 38, letterSpacing: -0.9 },
  introSubtitle: { marginTop: spacing.sm, color: colors.textMuted, fontFamily: 'InstrumentSans', fontSize: 16, lineHeight: 22 },
  primaryButton: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingHorizontal: spacing.xl, borderRadius: radius.full, backgroundColor: colors.inverseSurface },
  primaryPressed: { transform: [{ scale: 0.985 }], opacity: 0.9 },
  primaryLabel: { color: colors.inverseLabel, fontFamily: 'InstrumentSansSemiBold', fontSize: 16 },
  sectionHeader: { marginTop: spacing.huge, marginBottom: spacing.md },
  sectionHeaderCompact: { marginTop: 0, marginBottom: 0 },
  sectionTitle: { color: colors.text, fontFamily: 'InstrumentSansBold', fontSize: 22, lineHeight: 27, letterSpacing: -0.4 },
  sectionSubtitle: { marginTop: spacing.xs, color: colors.textMuted, fontFamily: 'InstrumentSans', fontSize: 14, lineHeight: 20 },
  carouselBleed: { marginHorizontal: -spacing.xl, overflow: 'visible' },
  createRow: { flexDirection: 'row', gap: spacing.md },
  createRowMobile: { paddingHorizontal: spacing.xl, paddingVertical: spacing.sm },
  createCard: { minHeight: 390, padding: spacing.xl, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.card, ...shadows.card },
  createCardDesktop: { flex: 1 },
  createCardDark: { backgroundColor: colors.ink },
  createCardPressed: { transform: [{ scale: 0.988 }], opacity: 0.94 },
  createCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardEyebrow: { color: colors.textMuted, fontFamily: 'InstrumentSansBold', fontSize: 11, letterSpacing: 1.5 },
  cardIconBed: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 15, borderCurve: 'continuous', backgroundColor: colors.fill },
  cardIconBedDark: { backgroundColor: 'rgba(255,255,255,0.12)' },
  cardArtwork: { height: 126, alignItems: 'center', justifyContent: 'center' },
  heroScript: { color: colors.ink, fontFamily: 'NotoNastaliqSemiBold', fontSize: 64, lineHeight: 104, writingDirection: 'rtl' },
  voiceMark: { height: 60, flexDirection: 'row', alignItems: 'center', gap: 8 },
  voiceBar: { width: 7, borderRadius: radius.full, backgroundColor: colors.saffron },
  createTitle: { maxWidth: 390, color: colors.text, fontFamily: 'InstrumentSansBold', fontSize: 25, lineHeight: 29, letterSpacing: -0.55 },
  createBody: { maxWidth: 460, marginTop: spacing.sm, color: colors.textMuted, fontFamily: 'InstrumentSans', fontSize: 14, lineHeight: 21 },
  cardTextDark: { color: colors.white },
  cardTextMutedDark: { color: 'rgba(255,255,255,0.67)' },
  cardAction: { alignSelf: 'flex-start', height: 44, marginTop: 'auto', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, borderRadius: radius.full, backgroundColor: colors.inverseSurface },
  cardActionDark: { backgroundColor: colors.white },
  cardActionText: { color: colors.white, fontFamily: 'InstrumentSansSemiBold', fontSize: 14 },
  cardActionTextDark: { color: colors.ink },
  sectionWithAction: { marginTop: spacing.huge, marginBottom: spacing.md, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.md },
  sortButton: { height: 38, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.sm, backgroundColor: colors.card },
  sortButtonText: { color: colors.textMuted, fontFamily: 'InstrumentSansSemiBold', fontSize: 12 },
  scopeTabs: { alignSelf: 'flex-start', marginBottom: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: 4, borderRadius: radius.sm, backgroundColor: colors.fill },
  scopeTab: { height: 34, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.xs },
  scopeTabActive: { backgroundColor: colors.card },
  scopeTabText: { color: colors.textMuted, fontFamily: 'InstrumentSansMedium', fontSize: 12 },
  scopeTabTextActive: { color: colors.text, fontFamily: 'InstrumentSansSemiBold' },
  scopeCount: { minWidth: 17, height: 17, borderRadius: radius.full, textAlign: 'center', color: colors.textFaint, backgroundColor: colors.fillStrong, fontFamily: 'InstrumentSansMedium', fontSize: 9, lineHeight: 17 },
  scopeCountActive: { color: colors.ink, backgroundColor: colors.accentBg },
  documentSurface: { overflow: 'hidden', borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: colors.card },
  documentRow: { minHeight: 92, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  documentRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  documentRowPressed: { backgroundColor: colors.fill },
  documentPreview: { width: 58, height: 66, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderCurve: 'continuous', backgroundColor: colors.accentBg },
  documentPreviewWarm: { backgroundColor: colors.saffronPale },
  documentCopy: { flex: 1, minWidth: 0 },
  documentTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  documentTitle: { color: colors.text, fontFamily: 'InstrumentSansSemiBold', fontSize: 16, lineHeight: 20 },
  documentMeta: { marginTop: spacing.xs, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  documentMetaText: { color: colors.textFaint, fontFamily: 'InstrumentSans', fontSize: 11 },
  documentScript: { marginTop: spacing.xs, color: colors.ink, fontFamily: 'NotoNastaliq', fontSize: 12, lineHeight: 20, textAlign: 'right', writingDirection: 'rtl' },
  documentActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  rowAction: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: radius.xs },
  emptyState: { alignItems: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.huge },
  emptyIcon: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderCurve: 'continuous', backgroundColor: colors.accentBg },
  emptyTitle: { marginTop: spacing.lg, color: colors.text, fontFamily: 'InstrumentSansBold', fontSize: 18 },
  emptyBody: { maxWidth: 310, marginTop: spacing.xs, color: colors.textMuted, fontFamily: 'InstrumentSans', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  emptyAction: { marginTop: spacing.lg, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  emptyActionText: { color: colors.ink, fontFamily: 'InstrumentSansSemiBold', fontSize: 14 },
  languageCard: { marginTop: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: colors.cardWarm },
  languageCardDesktop: { paddingHorizontal: spacing.xl, paddingVertical: spacing.lg },
  languageGlyphBed: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderCurve: 'continuous', backgroundColor: colors.saffronPale },
  languageGlyph: { color: colors.ink, fontFamily: 'NotoNastaliqSemiBold', fontSize: 25, lineHeight: 43 },
  languageCopy: { flex: 1 },
  languageTitle: { color: colors.text, fontFamily: 'InstrumentSansSemiBold', fontSize: 15 },
  languageBody: { maxWidth: 580, marginTop: spacing.xs, color: colors.textMuted, fontFamily: 'InstrumentSans', fontSize: 12, lineHeight: 18 },
  languageName: { color: colors.ink, fontFamily: 'NotoNastaliqSemiBold', fontSize: 24, lineHeight: 42, writingDirection: 'rtl' },
  floatingNav: { position: 'absolute', left: '50%', bottom: 18, width: 282, height: 64, transform: [{ translateX: -141 }], flexDirection: 'row', alignItems: 'center', padding: 4, borderRadius: radius.full, backgroundColor: 'rgba(255,255,255,0.96)' },
  tabButton: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', gap: spacing.xxs, borderRadius: radius.full },
  tabButtonActive: { backgroundColor: colors.fill },
  tabLabel: { color: colors.textMuted, fontFamily: 'InstrumentSansMedium', fontSize: 10 },
  tabLabelActive: { color: colors.text, fontFamily: 'InstrumentSansSemiBold' },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(15, 24, 21, 0.28)' },
  sheet: { width: '100%', maxWidth: 520, alignSelf: 'center', padding: spacing.xl, paddingBottom: process.env.EXPO_OS === 'ios' ? 36 : spacing.xl, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, backgroundColor: colors.card },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.line },
  sheetTitle: { flex: 1, color: colors.text, fontFamily: 'InstrumentSansBold', fontSize: 18 },
  sheetClose: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: colors.fill },
  sheetActions: { paddingTop: spacing.sm },
  sheetAction: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.sm },
  sheetActionText: { flex: 1, color: colors.text, fontFamily: 'InstrumentSansMedium', fontSize: 15 },
  destructiveText: { color: colors.rose },
  activeDot: { width: 8, height: 8, borderRadius: radius.full, backgroundColor: colors.positive },
  renameForm: { paddingTop: spacing.md, gap: spacing.sm },
  renameLabel: { color: colors.textMuted, fontFamily: 'InstrumentSansMedium', fontSize: 12 },
  renameInput: { height: 48, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.lineStrong, borderRadius: radius.sm, color: colors.text, backgroundColor: colors.ivory, fontFamily: 'InstrumentSansMedium', fontSize: 15, outlineStyle: 'none' } as any,
  renameSave: { height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: colors.ink },
  renameSaveText: { color: colors.white, fontFamily: 'InstrumentSansSemiBold', fontSize: 14 },
  disabled: { opacity: 0.4 },
});
