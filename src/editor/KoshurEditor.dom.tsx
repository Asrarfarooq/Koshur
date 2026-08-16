'use dom';

import { Editor as TiptapEditor, Extension, Node as TiptapNode, mergeAttributes } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import { Link } from '@tiptap/extension-link';
import { TextAlign } from '@tiptap/extension-text-align';
import { TextStyle } from '@tiptap/extension-text-style';
import AlignCenter from 'lucide-react/dist/esm/icons/align-center';
import AlignJustify from 'lucide-react/dist/esm/icons/align-justify';
import AlignRight from 'lucide-react/dist/esm/icons/align-right';
import CornerDownLeft from 'lucide-react/dist/esm/icons/corner-down-left';
import Delete from 'lucide-react/dist/esm/icons/delete';
import Keyboard from 'lucide-react/dist/esm/icons/keyboard';
import List from 'lucide-react/dist/esm/icons/list';
import ListOrdered from 'lucide-react/dist/esm/icons/list-ordered';
import Link2 from 'lucide-react/dist/esm/icons/link-2';
import Mic from 'lucide-react/dist/esm/icons/mic';
import Quote from 'lucide-react/dist/esm/icons/quote';
import Redo2 from 'lucide-react/dist/esm/icons/redo-2';
import SeparatorHorizontal from 'lucide-react/dist/esm/icons/separator-horizontal';
import Settings2 from 'lucide-react/dist/esm/icons/settings-2';
import Undo2 from 'lucide-react/dist/esm/icons/undo-2';
import Unlink from 'lucide-react/dist/esm/icons/unlink';
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import conformanceSuite from '../../tests/fixtures/kashmiri-conformance.json';
import type { DocumentLayout, DocumentMarginPreset, DocumentPageSize, DocumentTypeface } from '../types/document';
import { cleanPastedHtml, cleanPastedText, safeLinkHref } from './paste-cleanup';
import { kashmiriDiacritics, kashmiriLetterRows, kashmiriNumberRows } from './kashmiri-keyboard';
import { PAGE_GEOMETRIES } from './pagination';

export type EditorConformanceCheck = {
  name: string;
  passed: boolean;
  detail?: string;
};

export type EditorConformanceReport = {
  hostOS: string;
  passed: boolean;
  durationMs: number;
  checks: EditorConformanceCheck[];
};

type Props = {
  diagnosticRequest: number;
  initialContent: string;
  initialLayout: DocumentLayout;
  onDocumentChange: (content: string, preview: string, wordCount: number) => Promise<void>;
  onConformanceReport: (report: EditorConformanceReport) => Promise<void>;
  onLayoutChange: (layout: DocumentLayout) => Promise<void>;
  onRecoveryChange: (content: string, preview: string, wordCount: number) => void;
  dom?: import('expo/dom').DOMProps;
};

type PendingDocumentChange = {
  content: string;
  preview: string;
  wordCount: number;
};

const FontSize = Extension.create({
  name: 'fontSize',
  addGlobalAttributes() {
    return [
      {
        types: ['textStyle'],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) => element.style.fontSize?.replace('px', ''),
            renderHTML: (attributes) =>
              attributes.fontSize ? { style: `font-size: ${attributes.fontSize}px` } : {},
          },
        },
      },
    ];
  },
});

const Typeface = Extension.create({
  name: 'typeface',
  addGlobalAttributes() {
    return [
      {
        types: ['textStyle'],
        attributes: {
          typeface: {
            default: null,
            parseHTML: (element) => element.getAttribute('data-typeface'),
            renderHTML: (attributes) =>
              attributes.typeface === 'narqalam' || attributes.typeface === 'nastaliq'
                ? { 'data-typeface': attributes.typeface }
                : {},
          },
        },
      },
    ];
  },
});

const PageBreak = TiptapNode.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: 'div[data-page-break]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-page-break': 'true',
        role: 'separator',
        'aria-label': 'Page break',
      }),
    ];
  },
  addKeyboardShortcuts() {
    return {
      'Mod-Enter': () => this.editor.commands.insertContent({ type: this.name }),
    };
  },
});

const EditorShortcuts = Extension.create({
  name: 'editorShortcuts',
  priority: 1_000,
  addKeyboardShortcuts() {
    return {
      'Mod-z': () => this.editor.commands.undo(),
      'Mod-Shift-z': () => this.editor.commands.redo(),
      'Mod-y': () => this.editor.commands.redo(),
      'Mod-b': () => this.editor.commands.toggleBold(),
      'Mod-i': () => this.editor.commands.toggleItalic(),
      'Mod-u': () => this.editor.commands.toggleUnderline(),
    };
  },
});

function createEditorExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: false,
    }),
    TextStyle,
    FontSize,
    Typeface,
    PageBreak,
    EditorShortcuts,
    Link.configure({
      autolink: true,
      linkOnPaste: true,
      openOnClick: false,
      enableClickSelection: true,
      defaultProtocol: 'https',
      HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
      isAllowedUri: (url, context) => context.defaultValidate(url) && Boolean(safeLinkHref(url)),
    }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
  ];
}

function safeContent(content: string) {
  try {
    return JSON.parse(content);
  } catch {
    return { type: 'doc', content: [{ type: 'paragraph' }] };
  }
}

function previousGraphemeLength(value: string) {
  if (!value) return 0;
  if (typeof Intl.Segmenter === 'function') {
    const segments = Array.from(new Intl.Segmenter('ks', { granularity: 'grapheme' }).segment(value));
    return segments.at(-1)?.segment.length ?? 0;
  }
  return Array.from(value).at(-1)?.length ?? 0;
}

function deletePreviousGrapheme(editor: TiptapEditor) {
  const deleted = editor
    .chain()
    .focus(undefined, { scrollIntoView: false })
    .command(({ state, dispatch }) => {
      const { empty, from, to, $from } = state.selection;
      if (!empty) {
        dispatch?.(state.tr.delete(from, to));
        return true;
      }

      const previousText = $from.nodeBefore?.isText ? ($from.nodeBefore.text ?? '') : '';
      const length = previousGraphemeLength(previousText);
      if (!length) return false;

      dispatch?.(state.tr.delete(from - length, from));
      return true;
    })
    .run();

  if (!deleted) {
    return editor.chain().focus(undefined, { scrollIntoView: false }).joinBackward().run();
  }
  return true;
}

function codePoints(value: string) {
  return [...value].map((character) =>
    `U+${character.codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0')}`,
  );
}

function textDocument(text = '') {
  return {
    type: 'doc',
    content: [{
      type: 'paragraph',
      content: text ? [{ type: 'text', text }] : undefined,
    }],
  };
}

async function runEditorConformance(): Promise<EditorConformanceReport> {
  const startedAt = performance.now();
  const checks: EditorConformanceCheck[] = [];
  const record = (name: string, passed: boolean, detail?: string) => {
    checks.push({ name, passed, ...(detail ? { detail } : {}) });
  };
  const createProbe = () => new TiptapEditor({
    extensions: createEditorExtensions(),
    content: textDocument(),
    editorProps: { attributes: { dir: 'rtl', lang: 'ks' } },
  });

  const fixtureProbe = createProbe();
  try {
    for (const fixture of conformanceSuite.fixtures) {
      fixtureProbe.commands.setContent(textDocument(fixture.text));
      const actualText = fixtureProbe.getText();
      record(`${fixture.id}: exact text`, actualText === fixture.text, actualText);
      record(
        `${fixture.id}: exact code points`,
        JSON.stringify(codePoints(actualText)) === JSON.stringify(fixture.codePoints),
        codePoints(actualText).join(' '),
      );
    }
  } finally {
    fixtureProbe.destroy();
  }

  const cursorFixture = conformanceSuite.fixtures.find((fixture) => fixture.id === 'welcome-sentence');
  const cursorProbe = createProbe();
  try {
    const source = cursorFixture?.text ?? 'کأشُر';
    let cursorPassed = true;
    let failedOffset = -1;
    for (let offset = 0; offset <= source.length; offset += 1) {
      cursorProbe.commands.setContent(textDocument(source));
      cursorProbe.commands.setTextSelection(offset + 1);
      cursorProbe.commands.insertContent('ؠ');
      const expected = `${source.slice(0, offset)}ؠ${source.slice(offset)}`;
      if (cursorProbe.getText() !== expected) {
        cursorPassed = false;
        failedOffset = offset;
        break;
      }
    }
    record('cursor insertion at every UTF-16 boundary', cursorPassed, failedOffset >= 0 ? `offset ${failedOffset}` : undefined);
  } finally {
    cursorProbe.destroy();
  }

  const keyboardProbe = createProbe();
  try {
    const keyboardSequence = [
      ...kashmiriLetterRows.flat(),
      ...kashmiriDiacritics,
      ...kashmiriNumberRows.flat(),
    ].join('');
    for (const character of keyboardSequence) keyboardProbe.commands.insertContent(character);
    record('on-screen keyboard sequence', keyboardProbe.getText() === keyboardSequence, keyboardProbe.getText());
  } finally {
    keyboardProbe.destroy();
  }

  const historyProbe = createProbe();
  try {
    historyProbe.commands.insertContent('کأشُر');
    const inserted = historyProbe.getText() === 'کأشُر';
    historyProbe.commands.undo();
    const undone = historyProbe.getText() === '';
    historyProbe.commands.redo();
    const redone = historyProbe.getText() === 'کأشُر';
    record('undo and redo exact text', inserted && undone && redone);
  } finally {
    historyProbe.destroy();
  }

  const graphemeProbe = createProbe();
  try {
    graphemeProbe.commands.setContent(textDocument('میٛ'));
    graphemeProbe.commands.setTextSelection('میٛ'.length + 1);
    deletePreviousGrapheme(graphemeProbe);
    record('grapheme-aware combining-mark deletion', graphemeProbe.getText() === 'م', graphemeProbe.getText());
  } finally {
    graphemeProbe.destroy();
  }

  const [notoFaces, narqalamFaces] = await Promise.all([
    document.fonts.load("16px 'Noto Nastaliq Koshur'", 'کأشُر'),
    document.fonts.load("16px 'Narqalam Koshur'", 'کأشُر'),
  ]);
  record('Noto Nastaliq font loaded', notoFaces.length > 0 && document.fonts.check("16px 'Noto Nastaliq Koshur'", 'کأشُر'));
  record('Narqalam font loaded', narqalamFaces.length > 0 && document.fonts.check("16px 'Narqalam Koshur'", 'کأشُر'));
  record('paste cleanup preserves join controls', cleanPastedText('ک\u200Cأ\u200Dش') === 'ک\u200Cأ\u200Dش');

  return {
    hostOS: process.env.EXPO_DOM_HOST_OS ?? 'web',
    passed: checks.every((check) => check.passed),
    durationMs: Math.round(performance.now() - startedAt),
    checks,
  };
}

export default function KoshurEditor({ diagnosticRequest, initialContent, initialLayout, onConformanceReport, onDocumentChange, onLayoutChange, onRecoveryChange }: Props) {
  const [keyboardOpen, setKeyboardOpen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 780,
  );
  const [listening, setListening] = useState(false);
  const [numberLayer, setNumberLayer] = useState(false);
  const [fontSize, setFontSize] = useState(22);
  const [blockStyle, setBlockStyle] = useState('paragraph');
  const [layout, setLayout] = useState(initialLayout);
  const [linkOpen, setLinkOpen] = useState(false);
  const [pageSetupOpen, setPageSetupOpen] = useState(false);
  const [linkValue, setLinkValue] = useState('');
  const [linkError, setLinkError] = useState('');
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingChange = useRef<PendingDocumentChange | null>(null);
  const onDocumentChangeRef = useRef(onDocumentChange);
  const onRecoveryChangeRef = useRef(onRecoveryChange);
  const handledDiagnosticRequest = useRef(0);

  useEffect(() => {
    onDocumentChangeRef.current = onDocumentChange;
    onRecoveryChangeRef.current = onRecoveryChange;
  }, [onDocumentChange, onRecoveryChange]);

  const flushPendingChange = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const change = pendingChange.current;
    if (!change) return;
    pendingChange.current = null;
    void onDocumentChangeRef.current(change.content, change.preview, change.wordCount);
  }, []);

  const extensions = useMemo(() => createEditorExtensions(), []);

  const editor = useEditor({
    extensions,
    content: safeContent(initialContent),
    textDirection: 'rtl',
    editorProps: {
      attributes: {
        dir: 'rtl',
        lang: 'ks',
        class: 'koshur-prosemirror',
        spellcheck: 'false',
        'aria-label': 'Kashmiri document editor',
      },
      transformPastedHTML: cleanPastedHtml,
      transformPastedText: cleanPastedText,
    },
    onUpdate: ({ editor: activeEditor }) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      const text = activeEditor.getText().trim();
      pendingChange.current = {
        content: JSON.stringify(activeEditor.getJSON()),
        preview: text.slice(0, 72) || 'Start writing in Kashmiri…',
        wordCount: text ? text.split(/\s+/u).length : 0,
      };
      onRecoveryChangeRef.current(
        pendingChange.current.content,
        pendingChange.current.preview,
        pendingChange.current.wordCount,
      );
      saveTimer.current = setTimeout(flushPendingChange, 550);
    },
  });

  useEffect(() => {
    if (diagnosticRequest <= 0 || handledDiagnosticRequest.current === diagnosticRequest) return;
    handledDiagnosticRequest.current = diagnosticRequest;
    void runEditorConformance()
      .then(onConformanceReport)
      .catch((error) => onConformanceReport({
        hostOS: process.env.EXPO_DOM_HOST_OS ?? 'web',
        passed: false,
        durationMs: 0,
        checks: [{
          name: 'Diagnostic runner',
          passed: false,
          detail: error instanceof Error ? error.message : 'Unknown error',
        }],
      }));
  }, [diagnosticRequest, onConformanceReport]);

  useEffect(() => {
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') flushPendingChange();
    };
    window.addEventListener('pagehide', flushPendingChange);
    document.addEventListener('visibilitychange', flushWhenHidden);
    return () => {
      window.removeEventListener('pagehide', flushPendingChange);
      document.removeEventListener('visibilitychange', flushWhenHidden);
      flushPendingChange();
    };
  }, [flushPendingChange]);

  const openLinkEditor = useCallback(() => {
    if (!editor) return;
    setLinkValue(editor.getAttributes('link').href ?? '');
    setLinkError('');
    setLinkOpen(true);
  }, [editor]);

  useEffect(() => {
    const openLinkShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        openLinkEditor();
      }
    };
    window.addEventListener('keydown', openLinkShortcut);
    return () => window.removeEventListener('keydown', openLinkShortcut);
  }, [openLinkEditor]);

  useEffect(() => {
    if (!editor) return;
    const editorElement = editor.view.dom;
    editorElement.setAttribute('inputmode', keyboardOpen ? 'none' : 'text');
    editorElement.setAttribute('enterkeyhint', 'enter');
  }, [editor, keyboardOpen]);

  useEffect(() => {
    if (!editor) return;
    const syncToolbar = () => {
      if (editor.isActive('heading', { level: 1 })) setBlockStyle('heading-1');
      else if (editor.isActive('heading', { level: 2 })) setBlockStyle('heading-2');
      else if (editor.isActive('heading', { level: 3 })) setBlockStyle('heading-3');
      else setBlockStyle('paragraph');

    };
    syncToolbar();
    editor.on('selectionUpdate', syncToolbar);
    editor.on('transaction', syncToolbar);
    return () => {
      editor.off('selectionUpdate', syncToolbar);
      editor.off('transaction', syncToolbar);
    };
  }, [editor]);

  const keepSelection = (event: React.PointerEvent) => event.preventDefault();

  const insert = useCallback(
    (value: string) => {
      editor?.chain().focus(undefined, { scrollIntoView: false }).insertContent(value).run();
    },
    [editor],
  );

  const backspace = useCallback(() => {
    if (!editor) return;
    deletePreviousGrapheme(editor);
  }, [editor]);

  const enter = useCallback(() => {
    editor?.chain().focus(undefined, { scrollIntoView: false }).enter().run();
  }, [editor]);

  const setSize = (next: number) => {
    if (!editor) return;
    setFontSize(next);
    editor.chain().focus(undefined, { scrollIntoView: false }).setMark('textStyle', { fontSize: next }).run();
  };

  const setBlock = (next: string) => {
    setBlockStyle(next);
    if (next === 'paragraph') {
      editor?.chain().focus(undefined, { scrollIntoView: false }).setParagraph().run();
      return;
    }
    const level = Number(next.at(-1)) as 1 | 2 | 3;
    editor?.chain().focus(undefined, { scrollIntoView: false }).setHeading({ level }).run();
  };

  const updateLayout = (patch: Partial<DocumentLayout>) => {
    const next = { ...layout, ...patch };
    setLayout(next);
    void onLayoutChange(next);
  };

  const setDocumentTypeface = (next: DocumentTypeface) => updateLayout({ typeface: next });

  const insertPageBreak = () => {
    editor?.chain().focus(undefined, { scrollIntoView: false }).insertContent({ type: 'pageBreak' }).run();
  };

  const applyLink = () => {
    if (!editor) return;
    const href = safeLinkHref(linkValue);
    if (!href) {
      setLinkError('Use a web, email, or telephone link.');
      return;
    }
    const { empty } = editor.state.selection;
    if (empty && !editor.isActive('link')) {
      editor.chain().focus(undefined, { scrollIntoView: false }).insertContent({
        type: 'text',
        text: href,
        marks: [{ type: 'link', attrs: { href, target: '_blank', rel: 'noopener noreferrer' } }],
      }).run();
    } else {
      editor.chain().focus(undefined, { scrollIntoView: false }).extendMarkRange('link').setLink({ href }).run();
    }
    setLinkOpen(false);
  };

  const removeLink = () => {
    editor?.chain().focus(undefined, { scrollIntoView: false }).extendMarkRange('link').unsetLink().run();
    setLinkOpen(false);
  };

  if (!editor) return <div className="editor-loading">Preparing your page…</div>;

  const geometry = PAGE_GEOMETRIES[layout.pageSize];
  const horizontalMargin = layout.margins === 'narrow'
    ? 48
    : layout.margins === 'wide'
      ? 104
      : geometry.marginRight;
  const verticalMargin = layout.margins === 'narrow'
    ? 52
    : layout.margins === 'wide'
      ? 108
      : geometry.marginTop;
  const pageStyle = {
    '--page-width': `${geometry.pageWidth}px`,
    '--page-height': `${geometry.pageHeight}px`,
    '--page-margin-x': `${horizontalMargin}px`,
    '--page-margin-y': `${verticalMargin}px`,
    '--page-zoom': layout.zoom,
  } as CSSProperties;

  return (
    <div className={`editor-shell ${keyboardOpen ? 'keyboard-visible' : ''} typeface-${layout.typeface}`}>
      <style>{styles}</style>

      <div className="format-bar" role="toolbar" aria-label="Document formatting">
        <div className="toolbar-group history-group">
          <ToolButton label={<Undo2 size={16} strokeWidth={1.8} />} title="Undo (Command/Control + Z)" onClick={() => editor.chain().focus(undefined, { scrollIntoView: false }).undo().run()} />
          <ToolButton label={<Redo2 size={16} strokeWidth={1.8} />} title="Redo (Command/Control + Shift + Z)" onClick={() => editor.chain().focus(undefined, { scrollIntoView: false }).redo().run()} />
        </div>
        <span className="divider" />
        <label className="select-wrap block-select" aria-label="Paragraph style">
          <select value={blockStyle} onChange={(event) => setBlock(event.target.value)}>
            <option value="paragraph">Body</option>
            <option value="heading-1">Title</option>
            <option value="heading-2">Heading</option>
            <option value="heading-3">Subheading</option>
          </select>
        </label>
        <label className="select-wrap typeface-select" aria-label="Kashmiri typeface">
          <select value={layout.typeface} onChange={(event) => setDocumentTypeface(event.target.value as DocumentTypeface)}>
            <option value="nastaliq">Nastaliq</option>
            <option value="narqalam">Narqalam</option>
          </select>
        </label>
        <span className="divider optional" />
        <div className="toolbar-group">
          <ToolButton label="B" title="Bold" active={editor.isActive('bold')} onClick={() => editor.chain().focus(undefined, { scrollIntoView: false }).toggleBold().run()} strong />
          <ToolButton label="I" title="Italic" active={editor.isActive('italic')} onClick={() => editor.chain().focus(undefined, { scrollIntoView: false }).toggleItalic().run()} italic />
          <ToolButton label="U" title="Underline" active={editor.isActive('underline')} onClick={() => editor.chain().focus(undefined, { scrollIntoView: false }).toggleUnderline().run()} underline />
        </div>
        <span className="divider size-divider" />
        <div className="size-control">
          <button onPointerDown={keepSelection} onClick={() => setSize(Math.max(14, fontSize - 2))}>−</button>
          <span>{fontSize}</span>
          <button onPointerDown={keepSelection} onClick={() => setSize(Math.min(42, fontSize + 2))}>+</button>
        </div>
        <span className="divider optional" />
        <div className="toolbar-group optional">
          <ToolButton label={<AlignRight size={16} strokeWidth={1.8} />} title="Align right" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus(undefined, { scrollIntoView: false }).setTextAlign('right').run()} />
          <ToolButton label={<AlignCenter size={16} strokeWidth={1.8} />} title="Align center" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus(undefined, { scrollIntoView: false }).setTextAlign('center').run()} />
          <ToolButton label={<AlignJustify size={16} strokeWidth={1.8} />} title="Justify" active={editor.isActive({ textAlign: 'justify' })} onClick={() => editor.chain().focus(undefined, { scrollIntoView: false }).setTextAlign('justify').run()} />
        </div>
        <span className="divider optional rich-divider" />
        <div className="toolbar-group rich-tools">
          <ToolButton label={<List size={16} strokeWidth={1.8} />} title="Bulleted list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus(undefined, { scrollIntoView: false }).toggleBulletList().run()} />
          <ToolButton label={<ListOrdered size={16} strokeWidth={1.8} />} title="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus(undefined, { scrollIntoView: false }).toggleOrderedList().run()} />
          <ToolButton label={<Quote size={16} strokeWidth={1.8} />} title="Block quote" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus(undefined, { scrollIntoView: false }).toggleBlockquote().run()} />
          <ToolButton label={<Link2 size={16} strokeWidth={1.8} />} title="Add or edit link (Command/Control + K)" active={editor.isActive('link')} onClick={openLinkEditor} />
          <ToolButton label={<SeparatorHorizontal size={16} strokeWidth={1.8} />} title="Insert page break (Command/Control + Enter)" onClick={insertPageBreak} />
        </div>
        <div className="toolbar-spacer" />
        <button
          aria-label="Page setup"
          className="page-setup-button"
          title="Page setup"
          onClick={() => setPageSetupOpen(true)}
        >
          <Settings2 size={15} strokeWidth={1.8} />
          <span>{layout.pageSize.toUpperCase()} · {Math.round(layout.zoom * 100)}%</span>
        </button>
        <button
          aria-label={keyboardOpen ? 'Hide Kashmiri keyboard' : 'Show Kashmiri keyboard'}
          className={`keyboard-toggle ${keyboardOpen ? 'active' : ''}`}
          onClick={() => setKeyboardOpen((open) => !open)}
        >
          <Keyboard className="keyboard-symbol" size={16} strokeWidth={1.8} />
          <span className="keyboard-label">Kashmiri</span>
        </button>
      </div>

      <main className="page-viewport">
        <div className="page-shadow" style={pageStyle}>
          <div className="page-margin-label">DOCUMENT</div>
          <EditorContent editor={editor} />
          <div className="page-number">{layout.pageSize.toUpperCase()} continuous draft · {Math.round(layout.zoom * 100)}%</div>
        </div>
      </main>

      <div className="context-bar">
        {listening ? (
          <>
            <div className="listen-status">
              <span className="record-dot" />
              <div className="wave"><i /><i /><i /><i /><i /></div>
              <span><strong>Listening</strong><small>Speak in Kashmiri</small></span>
            </div>
            <button className="done-button" onClick={() => setListening(false)}>Done</button>
          </>
        ) : (
          <>
            <div className="context-hint">
              <span className="language-mark" aria-hidden="true"><span>ؠ</span></span>
              <span><strong>Kashmiri input</strong><small>Tap a letter to write at the cursor</small></span>
            </div>
            <button className="mic-button" aria-label="Start dictation" onClick={() => setListening(true)}>
              <Mic size={15} strokeWidth={1.9} /> Dictate
            </button>
          </>
        )}
      </div>

      {keyboardOpen && (
        <section className="keyboard" aria-label="Kashmiri keyboard" onContextMenu={(event) => event.preventDefault()}>
          <div className="keyboard-actions">
            <div className="keyboard-action-buttons">
              <VirtualButton className="keyboard-action" label="Undo" onPress={() => editor.chain().focus(undefined, { scrollIntoView: false }).undo().run()}>
                <Undo2 size={14} strokeWidth={1.8} />
              </VirtualButton>
              <VirtualButton className="keyboard-action" label="Redo" onPress={() => editor.chain().focus(undefined, { scrollIntoView: false }).redo().run()}>
                <Redo2 size={14} strokeWidth={1.8} />
              </VirtualButton>
            </div>
            <span className="shortcut-note">⌘Z undo · ⇧⌘Z redo</span>
          </div>
          {!numberLayer && (
            <div className="diacritic-row">
              {kashmiriDiacritics.map((key) => (
                <Key key={key} value={key} onInsert={insert} small />
              ))}
            </div>
          )}
          {(numberLayer ? kashmiriNumberRows : kashmiriLetterRows).map((row, index) => (
            <div className={`key-row row-${index}`} key={index}>
              {!numberLayer && index === 2 && (
                <VirtualButton className="special-key shift" label="Insert Kashmiri Yeh" onPress={() => insert('ؠ')}>
                  <span className="key-glyph">ؠ</span>
                </VirtualButton>
              )}
              {row.map((key) => <Key key={key} value={key} onInsert={insert} />)}
              {index === 2 && (
                <VirtualButton className="special-key delete" label="Delete" onPress={backspace}><Delete size={17} strokeWidth={1.8} /></VirtualButton>
              )}
            </div>
          ))}
          <div className="key-row bottom-row">
            <VirtualButton
              className={`special-key numbers ${numberLayer ? 'active' : ''}`}
              label={numberLayer ? 'Show Kashmiri letters' : 'Show numbers and symbols'}
              pressed={numberLayer}
              onPress={() => setNumberLayer((active) => !active)}
            >
              {numberLayer ? 'ا ب پ' : '۱۲۳'}
            </VirtualButton>
            <VirtualButton className="space-key" label="Space" onPress={() => insert(' ')}><span>کأشُر</span></VirtualButton>
            <VirtualButton className="special-key enter" label="Enter" onPress={enter}><CornerDownLeft size={17} strokeWidth={1.8} /></VirtualButton>
          </div>
          <div className="unicode-note"><span>✓</span> Unicode-correct Kashmiri · Includes U+0620 Kashmiri Yeh</div>
        </section>
      )}

      {linkOpen && (
        <div className="link-dialog-layer" role="presentation" onMouseDown={() => setLinkOpen(false)}>
          <div className="link-dialog" role="dialog" aria-modal="true" aria-labelledby="link-dialog-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className="link-dialog-heading">
              <span><Link2 size={16} strokeWidth={1.9} /></span>
              <div><strong id="link-dialog-title">Document link</strong><small>Web, email, or telephone</small></div>
            </div>
            <input
              autoFocus
              dir="ltr"
              aria-label="Link address"
              value={linkValue}
              placeholder="https://example.com"
              onChange={(event) => { setLinkValue(event.target.value); setLinkError(''); }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') applyLink();
                if (event.key === 'Escape') setLinkOpen(false);
              }}
            />
            {linkError && <p className="link-error">{linkError}</p>}
            <div className="link-dialog-actions">
              {editor.isActive('link') && <button className="unlink-button" onClick={removeLink}><Unlink size={14} /> Remove</button>}
              <span />
              <button className="cancel-link" onClick={() => setLinkOpen(false)}>Cancel</button>
              <button className="apply-link" onClick={applyLink}>Apply link</button>
            </div>
          </div>
        </div>
      )}

      {pageSetupOpen && (
        <div className="link-dialog-layer" role="presentation" onMouseDown={() => setPageSetupOpen(false)}>
          <div className="page-setup-dialog" role="dialog" aria-modal="true" aria-labelledby="page-setup-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className="link-dialog-heading">
              <span><Settings2 size={16} strokeWidth={1.9} /></span>
              <div><strong id="page-setup-title">Page setup</strong><small>Saved with this document</small></div>
            </div>
            <LayoutChoice<DocumentPageSize>
              label="Paper"
              value={layout.pageSize}
              options={[['a4', 'A4'], ['letter', 'Letter']]}
              onChange={(pageSize) => updateLayout({ pageSize })}
            />
            <LayoutChoice<DocumentMarginPreset>
              label="Margins"
              value={layout.margins}
              options={[['narrow', 'Narrow'], ['normal', 'Normal'], ['wide', 'Wide']]}
              onChange={(margins) => updateLayout({ margins })}
            />
            <LayoutChoice<DocumentTypeface>
              label="Typeface"
              value={layout.typeface}
              options={[['nastaliq', 'نستعلیق'], ['narqalam', 'نرقلم']]}
              onChange={(typeface) => updateLayout({ typeface })}
              kashmiri
            />
            <label className="zoom-control">
              <span><strong>Zoom</strong><small>Screen only · export stays full size</small></span>
              <select value={layout.zoom} onChange={(event) => updateLayout({ zoom: Number(event.target.value) })}>
                {[0.75, 0.9, 1, 1.1, 1.25].map((zoom) => <option key={zoom} value={zoom}>{Math.round(zoom * 100)}%</option>)}
              </select>
            </label>
            <div className="page-setup-note">Automatic page reflow is being hardened separately. These settings change the document geometry without rewriting its content.</div>
            <div className="link-dialog-actions"><span /><button className="apply-link" onClick={() => setPageSetupOpen(false)}>Done</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

function LayoutChoice<T extends string>({ label, value, options, onChange, kashmiri = false }: {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
  kashmiri?: boolean;
}) {
  return (
    <fieldset className="layout-choice">
      <legend>{label}</legend>
      <div>
        {options.map(([option, text]) => (
          <button
            className={`${value === option ? 'active' : ''} ${kashmiri ? `type-preview type-preview-${option}` : ''}`}
            key={option}
            onClick={() => onChange(option)}
            type="button"
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function ToolButton({ label, title, onClick, active, strong, italic, underline }: { label: React.ReactNode; title: string; onClick: () => void; active?: boolean; strong?: boolean; italic?: boolean; underline?: boolean }) {
  return (
    <button
      title={title}
      aria-label={title}
      className={`tool-button ${active ? 'active' : ''}`}
      onPointerDown={(event) => event.preventDefault()}
      onClick={onClick}
      style={{ fontWeight: strong ? 800 : 500, fontStyle: italic ? 'italic' : 'normal', textDecoration: underline ? 'underline' : 'none' }}
    >
      {label}
    </button>
  );
}

function Key({ value, onInsert, small = false }: { value: string; onInsert: (value: string) => void; small?: boolean }) {
  const preview = small && /\p{M}/u.test(value) ? `ب${value}` : value;

  return (
    <VirtualButton
      className={small ? 'key diacritic-key' : 'key'}
      label={`Insert ${value}`}
      onPress={() => onInsert(value)}
    >
      <span className="key-glyph">{preview}</span>
    </VirtualButton>
  );
}

function VirtualButton({
  children,
  className,
  label,
  onPress,
  pressed,
}: {
  children: React.ReactNode;
  className: string;
  label: string;
  onPress: () => void;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      aria-pressed={pressed}
      onPointerDown={(event) => {
        event.preventDefault();
        onPress();
      }}
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
      onClick={(event) => {
        if (event.detail === 0) onPress();
      }}
    >
      {children}
    </button>
  );
}

const styles = String.raw`
  @font-face {
    font-family: 'Instrument Sans Koshur';
    src: url('${require('@expo-google-fonts/instrument-sans/400Regular/InstrumentSans_400Regular.ttf')}') format('truetype');
    font-weight: 400;
  }
  @font-face {
    font-family: 'Instrument Sans Koshur';
    src: url('${require('@expo-google-fonts/instrument-sans/600SemiBold/InstrumentSans_600SemiBold.ttf')}') format('truetype');
    font-weight: 600;
  }
  @font-face {
    font-family: 'Noto Nastaliq Koshur';
    src: url('${require('@expo-google-fonts/noto-nastaliq-urdu/400Regular/NotoNastaliqUrdu_400Regular.ttf')}') format('truetype');
    font-weight: 400;
  }
  @font-face {
    font-family: 'Noto Nastaliq Koshur';
    src: url('${require('@expo-google-fonts/noto-nastaliq-urdu/600SemiBold/NotoNastaliqUrdu_600SemiBold.ttf')}') format('truetype');
    font-weight: 600;
  }
  @font-face {
    font-family: 'Narqalam Koshur';
    src: url('${require('../../assets/fonts/Narqalam.ttf')}') format('truetype');
    font-weight: 400;
  }
  * { box-sizing: border-box; }
  html, body, #root { width: 100%; max-width: 100%; height: 100%; margin: 0; overflow: hidden; }
  body { background: #F3F3F1; color: #171C1A; font-family: 'Instrument Sans Koshur', ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
  button { font: inherit; -webkit-appearance: none; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .editor-shell { width: 100%; max-width: 100%; height: 100%; display: grid; grid-template-rows: 62px minmax(0,1fr) 68px; background: #F3F3F1; overflow: hidden; }
  .editor-shell.keyboard-visible { grid-template-rows: 62px minmax(160px,1fr) 68px auto; }
  .format-bar { z-index: 4; align-self: center; justify-self: center; width: min(1080px, calc(100% - 24px)); height: 50px; display: flex; align-items: center; gap: 7px; padding: 8px 10px; border: 0; border-radius: 18px; background: #FFFFFF; box-shadow: 0 1px 2px rgba(18,30,26,.05); }
  .toolbar-group { display: flex; gap: 3px; }
  .tool-button { width: 34px; height: 34px; border: 0; border-radius: 11px; color: #69716D; background: transparent; cursor: pointer; font-size: 13px; display: grid; place-items: center; }
  .tool-button:hover, .tool-button.active { color: #173A32; background: #E4EEE9; }
  .divider { width: 1px; height: 23px; background: rgba(23,28,26,.1); }
  .select-wrap { position: relative; height: 34px; flex: 0 0 auto; }
  .select-wrap::after { content: '⌄'; position: absolute; left: 9px; top: 7px; color: #78817C; font-size: 11px; pointer-events: none; }
  .select-wrap select { height: 34px; appearance: none; border: 0; border-radius: 11px; padding: 0 25px 0 10px; color: #31423C; background: #F0F1EE; font: 600 11px 'Instrument Sans Koshur', sans-serif; outline: none; cursor: pointer; }
  .select-wrap select:focus-visible { box-shadow: 0 0 0 2px #AFC7BB; }
  .block-select select { width: 82px; }
  .typeface-select select { width: 94px; }
  .size-control { height: 34px; display: flex; align-items: center; border: 0; border-radius: 11px; overflow: hidden; background: #F0F1EE; }
  .size-control button { width: 28px; height: 32px; border: 0; color: #53605B; background: transparent; cursor: pointer; }
  .size-control span { width: 28px; text-align: center; font-size: 11px; font-weight: 700; color: #17352F; }
  .toolbar-spacer { flex: 1; }
  .page-setup-button { height: 34px; padding: 0 11px; border: 0; border-radius: 11px; color: #53605B; background: transparent; display: flex; align-items: center; gap: 6px; cursor: pointer; }
  .page-setup-button:hover { color: #173A32; background: #E4EEE9; }
  .page-setup-button span { font-size: 9px; font-weight: 700; white-space: nowrap; }
  .keyboard-toggle { height: 36px; padding: 0 13px; border: 0; border-radius: 999px; color: #354740; background: #ECEDE9; display: flex; align-items: center; gap: 7px; cursor: pointer; }
  .keyboard-toggle.active { color: #FFFFFF; background: #173A32; }
  .keyboard-symbol { line-height: 1; }
  .keyboard-label { font-size: 11px; font-weight: 700; }
  .page-viewport { width: 100%; min-width: 0; min-height: 0; overflow: auto; overscroll-behavior: contain; overflow-anchor: none; padding: 18px 18px 72px; scrollbar-color: #BBC1BA transparent; }
  .page-shadow { width: var(--page-width); min-height: var(--page-height); margin: 0 auto; position: relative; overflow: visible; background: #FFFFFF; border: 0; border-radius: 28px; box-shadow: 0 1px 2px rgba(18,30,26,.04); zoom: var(--page-zoom); }
  .page-margin-label { position: absolute; top: 13px; left: 16px; color: #B3B5AF; font-size: 8px; letter-spacing: 1.4px; font-weight: 700; }
  .page-number { position: absolute; bottom: 18px; left: 0; right: 0; text-align: center; color: #A4A7A1; font-size: 8px; letter-spacing: .15px; }
  .tiptap { min-height: var(--page-height); padding: var(--page-margin-y) var(--page-margin-x); outline: none; }
  .koshur-prosemirror { min-width: 0; direction: rtl; text-align: right; white-space: pre-wrap; overflow-wrap: anywhere; font-family: 'Noto Nastaliq Koshur', 'Noto Nastaliq Urdu', serif; font-size: 22px; line-height: 2.2; color: #172D27; caret-color: #D29D36; }
  .typeface-narqalam .koshur-prosemirror { font-family: 'Narqalam Koshur', Scheherazade, serif; }
  .koshur-prosemirror [data-typeface='nastaliq'] { font-family: 'Noto Nastaliq Koshur', 'Noto Nastaliq Urdu', serif; }
  .koshur-prosemirror [data-typeface='narqalam'] { font-family: 'Narqalam Koshur', Scheherazade, serif; }
  .koshur-prosemirror p { margin: 0 0 1em; }
  .koshur-prosemirror h1 { font-size: 2.15em; line-height: 1.7; margin: 0 0 .7em; font-weight: 600; color: #17352F; }
  .koshur-prosemirror h2 { font-size: 1.65em; line-height: 1.8; margin: .9em 0 .5em; }
  .koshur-prosemirror h3 { font-size: 1.3em; line-height: 1.9; }
  .koshur-prosemirror ul, .koshur-prosemirror ol { margin: .2em 0 1em; padding-right: 1.4em; padding-left: 0; }
  .koshur-prosemirror li { padding-right: .18em; }
  .koshur-prosemirror li p { margin-bottom: .25em; }
  .koshur-prosemirror blockquote { margin: .7em 0 1.2em; padding: .2em 18px .2em 0; border-right: 3px solid #D29D36; color: #40534C; }
  .koshur-prosemirror a { color: #285F50; text-decoration-color: #D29D36; text-underline-offset: 4px; cursor: text; }
  .koshur-prosemirror [data-page-break] { position: relative; height: 30px; margin-top: 62px; margin-right: calc(0px - var(--page-margin-x)); margin-bottom: 62px; margin-left: calc(0px - var(--page-margin-x)); border: 0; border-top: 1px solid rgba(23,28,26,.06); border-bottom: 1px solid rgba(23,28,26,.06); background: #F3F3F1; break-after: page; page-break-after: always; }
  .koshur-prosemirror [data-page-break]::after { content: 'PAGE BREAK'; position: absolute; left: 50%; top: 50%; transform: translate(-50%,-50%); direction: ltr; color: #A1A59F; background: #F3F3F1; padding: 0 9px; font: 700 7px 'Instrument Sans Koshur', sans-serif; letter-spacing: 1.1px; }
  .koshur-prosemirror [data-page-break].ProseMirror-selectednode { background: #E7ECE8; border-color: #AFC7BB; }
  .koshur-prosemirror p.is-editor-empty:first-child::before { color: #A9ADA6; content: 'یہِ پیٚٹھ لیٛکھِو…'; float: right; height: 0; pointer-events: none; }
  .context-bar { z-index: 5; align-self: center; justify-self: center; width: min(760px, calc(100% - 24px)); height: 56px; display: flex; align-items: center; justify-content: space-between; padding: 8px 10px 8px 14px; border: 0; border-radius: 20px; background: #FFFFFF; box-shadow: 0 1px 2px rgba(18,30,26,.05); }
  .context-hint, .listen-status { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .context-hint strong, .listen-status strong { display: block; font-size: 11px; color: #273A34; }
  .context-hint small, .listen-status small { display: block; color: #858B87; font-size: 9px; margin-top: 2px; }
  .language-mark { flex: 0 0 34px; width: 34px; height: 34px; border-radius: 12px; display: grid; place-items: center; overflow: hidden; color: #173A32; background: #E4EEE9; }
  .language-mark > span { display: block; height: 34px; font-family: 'Noto Nastaliq Koshur', serif; font-size: 17px; line-height: 34px; transform: translateY(-5px); }
  .mic-button, .done-button { height: 40px; padding: 0 15px; border: 0; border-radius: 999px; color: #FFFFFF; background: #79584E; font-size: 11px; font-weight: 600; cursor: pointer; display: flex; align-items: center; gap: 7px; }
  .done-button { background: #173A32; }
  .record-dot { width: 9px; height: 9px; border-radius: 50%; background: #B85D55; box-shadow: 0 0 0 5px #F5DFDC; animation: pulse 1.4s infinite; }
  .wave { display: flex; align-items: center; gap: 2px; height: 22px; }
  .wave i { width: 2px; height: 8px; border-radius: 2px; background: #A65F57; animation: wave .9s ease-in-out infinite alternate; }
  .wave i:nth-child(2) { animation-delay: -.5s; } .wave i:nth-child(3) { animation-delay: -.2s; } .wave i:nth-child(4) { animation-delay: -.7s; }
  @keyframes pulse { 50% { box-shadow: 0 0 0 8px rgba(245,223,220,.4); } }
  @keyframes wave { to { height: 19px; } }
  .keyboard { width: 100%; min-width: 0; background: #DFE1DD; padding-top: 8px; padding-right: max(8px, env(safe-area-inset-right)); padding-bottom: calc(8px + env(safe-area-inset-bottom)); padding-left: max(8px, env(safe-area-inset-left)); border-top: 1px solid rgba(23,28,26,.08); -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
  .keyboard * { -webkit-touch-callout: none; -webkit-user-select: none; user-select: none; }
  .keyboard-actions { width: min(850px, 100%); height: 28px; margin: 0 auto 6px; display: flex; align-items: center; justify-content: space-between; direction: ltr; }
  .keyboard-action-buttons { display: flex; gap: 5px; }
  .keyboard-action { width: 34px; height: 26px; border: 0; border-radius: 9px; display: grid; place-items: center; color: #52605A; background: rgba(255,255,255,.56); cursor: pointer; }
  .keyboard-action:active { color: #173A32; background: #F5EACF; }
  .shortcut-note { color: #777F7A; font-size: 8px; letter-spacing: .15px; }
  .key-row, .diacritic-row { display: flex; justify-content: center; gap: 5px; margin-bottom: 5px; }
  .key { flex: 1 1 0; max-width: 60px; height: 43px; padding: 0; overflow: hidden; border: 0; border-radius: 10px; color: #173A32; background: #FFFFFF; box-shadow: 0 1px 0 #B8BBB5; font-family: 'Noto Nastaliq Koshur', serif; font-size: 21px; line-height: 1; cursor: pointer; display: grid; place-items: center; }
  .key-glyph { width: 100%; height: 100%; display: grid; place-items: center; line-height: 29px; transform: translateY(-2px); pointer-events: none; }
  .key:active, .special-key:active, .space-key:active { transform: translateY(1px); box-shadow: none; background: #F5EACF; }
  .diacritic-row { margin-bottom: 7px; }
  .diacritic-key { height: 32px; max-width: 46px; color: #40554D; background: rgba(255,254,250,.7); font-family: 'Narqalam Koshur', 'Noto Nastaliq Koshur', serif; font-size: 13px; }
  .diacritic-key .key-glyph { direction: ltr; line-height: 22px; transform: translateY(-1px); }
  .row-1 { padding-inline: 2.5%; }
  .row-2 { padding-inline: 0; }
  .row-3 { padding-inline: 5%; }
  .special-key { flex: .78; max-width: 52px; height: 43px; padding: 0; overflow: hidden; border: 0; border-radius: 10px; color: #344840; background: #BEC2BC; box-shadow: 0 1px 0 #9EA39C; font-size: 15px; font-weight: 600; cursor: pointer; display: grid; place-items: center; }
  .special-key.shift { font-family: 'Noto Nastaliq Koshur', serif; font-size: 20px; }
  .special-key.numbers.active { color: #FFFFFF; background: #173A32; box-shadow: 0 1px 0 #0D2822; font-family: 'Noto Nastaliq Koshur', serif; font-size: 12px; }
  .bottom-row { padding-inline: 7%; }
  .space-key { flex: 4; max-width: 340px; height: 43px; border: 0; border-radius: 10px; color: #67716D; background: #FFFFFF; box-shadow: 0 1px 0 #B8BBB5; cursor: pointer; }
  .space-key span { font-family: 'Noto Nastaliq Koshur', serif; font-size: 12px; opacity: .55; }
  .unicode-note { color: #69726E; text-align: center; font-size: 8px; letter-spacing: .25px; padding-top: 1px; }
  .unicode-note span { color: #547C62; font-weight: 800; }
  .editor-loading { height: 100%; display: grid; place-items: center; color: #64716B; background: #F3F3F1; font: 13px ui-sans-serif, system-ui; }
  .link-dialog-layer { position: fixed; z-index: 30; inset: 0; display: grid; place-items: center; padding: 18px; background: rgba(20,28,25,.28); backdrop-filter: blur(2px); direction: ltr; }
  .link-dialog { width: min(410px, 100%); padding: 20px; border-radius: 22px; background: #FFFEFA; box-shadow: 0 20px 70px rgba(15,27,23,.18); }
  .link-dialog-heading { display: flex; align-items: center; gap: 11px; margin-bottom: 16px; color: #173A32; }
  .link-dialog-heading > span { width: 34px; height: 34px; border-radius: 11px; display: grid; place-items: center; background: #E4EEE9; }
  .link-dialog-heading strong { display: block; font-size: 13px; }
  .link-dialog-heading small { display: block; margin-top: 2px; color: #7D8581; font-size: 9px; }
  .link-dialog input { width: 100%; height: 44px; padding: 0 13px; border: 1px solid #D7DDD8; border-radius: 12px; outline: none; color: #23332E; background: #FFFFFF; font: 12px 'Instrument Sans Koshur', sans-serif; }
  .link-dialog input:focus { border-color: #7EA494; box-shadow: 0 0 0 3px rgba(126,164,148,.16); }
  .link-error { margin: 7px 2px 0; color: #A44F49; font: 10px 'Instrument Sans Koshur', sans-serif; }
  .link-dialog-actions { display: flex; align-items: center; gap: 7px; margin-top: 15px; }
  .link-dialog-actions > span { flex: 1; }
  .link-dialog-actions button { height: 36px; padding: 0 12px; border: 0; border-radius: 11px; cursor: pointer; font-size: 10px; font-weight: 600; }
  .unlink-button { display: flex; align-items: center; gap: 5px; color: #9A5049; background: #F7E8E5; }
  .cancel-link { color: #56615C; background: #EEEFEA; }
  .apply-link { color: #FFFFFF; background: #173A32; }
  .page-setup-dialog { width: min(440px, 100%); padding: 20px; border-radius: 22px; background: #FFFEFA; box-shadow: 0 20px 70px rgba(15,27,23,.18); direction: ltr; }
  .layout-choice { margin: 0 0 15px; padding: 0; border: 0; }
  .layout-choice legend { margin-bottom: 7px; color: #68716D; font-size: 9px; font-weight: 700; letter-spacing: .3px; text-transform: uppercase; }
  .layout-choice > div { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 5px; padding: 4px; border-radius: 13px; background: #EEEFEA; }
  .layout-choice button { min-height: 36px; padding: 0 9px; border: 0; border-radius: 9px; color: #59645F; background: transparent; cursor: pointer; font-size: 10px; font-weight: 600; }
  .layout-choice button.active { color: #173A32; background: #FFFFFF; box-shadow: 0 1px 2px rgba(18,30,26,.08); }
  .layout-choice .type-preview { min-height: 48px; font-size: 18px; direction: rtl; }
  .layout-choice .type-preview-nastaliq { font-family: 'Noto Nastaliq Koshur', serif; }
  .layout-choice .type-preview-narqalam { font-family: 'Narqalam Koshur', serif; }
  .zoom-control { min-height: 54px; display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 3px; }
  .zoom-control span strong { display: block; color: #273A34; font-size: 11px; }
  .zoom-control span small { display: block; margin-top: 2px; color: #858B87; font-size: 9px; }
  .zoom-control select { width: 88px; height: 36px; padding: 0 10px; border: 0; border-radius: 10px; color: #31423C; background: #EEEFEA; font: 600 10px 'Instrument Sans Koshur', sans-serif; }
  .page-setup-note { margin-top: 12px; padding: 11px 12px; border-radius: 11px; color: #6E7772; background: #F3F3F1; font-size: 9px; line-height: 1.45; }
  @media (min-width: 900px) {
    .keyboard { padding-inline: max(30px, calc((100vw - 850px) / 2)); }
    .key { max-width: 66px; }
    .editor-shell.keyboard-visible .page-shadow { min-height: 760px; }
    .editor-shell.keyboard-visible .tiptap { min-height: 680px; }
  }
  @media (max-width: 650px) {
    .editor-shell { grid-template-rows: 58px minmax(0,1fr) 66px; }
    .editor-shell.keyboard-visible { grid-template-rows: 58px minmax(110px,1fr) 66px auto; }
    .format-bar { width: calc(100% - 16px); height: 48px; padding: 6px 7px; gap: 4px; border-radius: 16px; }
    .history-group, .history-group + .divider, .optional, .size-control, .size-divider { display: none; }
    .divider { margin: 0 1px; }
    .tool-button { width: 32px; height: 32px; }
    .block-select select { width: 72px; padding-right: 22px; }
    .typeface-select select { width: 82px; padding-right: 22px; }
    .rich-tools .tool-button:not(:nth-last-child(-n+2)) { display: none; }
    .rich-tools .tool-button { width: 28px; }
    .toolbar-group:not(.history-group) .tool-button { width: 29px; }
    .block-select select { width: 66px; }
    .typeface-select select { width: 74px; }
    .page-setup-button { width: 31px; padding: 0; justify-content: center; }
    .page-setup-button span { display: none; }
    .keyboard-toggle { margin-left: auto; padding: 0 9px; }
    .keyboard-label { display: none; }
    .page-viewport { padding: 8px 8px 42px; }
    .page-shadow { width: 100%; min-height: 630px; border-radius: 20px; zoom: 1; }
    .tiptap { min-height: 630px; padding: 43px 29px 56px; }
    .koshur-prosemirror [data-page-break] { margin: 42px -29px; }
    .koshur-prosemirror { font-size: 20px; line-height: 2.15; }
    .koshur-prosemirror h1 { font-size: 1.8em; }
    .context-bar { width: calc(100% - 16px); height: 56px; padding: 7px 8px 7px 12px; border-radius: 18px; }
    .context-hint small { max-width: 175px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .key-row, .diacritic-row { gap: 3px; margin-bottom: 4px; }
    .keyboard-actions { margin-bottom: 5px; padding: 0 2px; }
    .shortcut-note { display: none; }
    .key { height: 38px; border-radius: 9px; font-size: 18px; }
    .key-glyph { line-height: 26px; transform: translateY(-2px); }
    .diacritic-key { height: 28px; font-size: 11px; }
    .diacritic-key .key-glyph { line-height: 19px; transform: translateY(-1px); }
    .special-key, .space-key { height: 38px; border-radius: 9px; }
    .unicode-note { display: none; }
  }
`;
