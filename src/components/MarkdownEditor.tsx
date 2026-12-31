import {
  defaultKeymap,
  deleteLine,
  history,
  historyKeymap,
  indentMore,
  indentLess,
  moveLineDown,
  moveLineUp,
  redo,
  redoDepth,
  toggleComment,
  undo,
  undoDepth,
} from '@codemirror/commands';
import {markdown, markdownLanguage} from '@codemirror/lang-markdown';
import {
  HighlightStyle,
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from '@codemirror/language';
import {languages} from '@codemirror/language-data';
import {
  openSearchPanel,
  search,
  searchKeymap,
  selectNextOccurrence,
} from '@codemirror/search';
import {Compartment, EditorSelection, EditorState} from '@codemirror/state';
import {
  EditorView,
  crosshairCursor,
  drawSelection,
  dropCursor,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  rectangularSelection,
} from '@codemirror/view';
import {tags as t} from '@lezer/highlight';
import {forwardRef, useEffect, useImperativeHandle, useRef} from 'react';
import {CursorStats, ThemeConfig} from '../types/workspace';

export interface MarkdownEditorHandle {
  undo: () => void;
  redo: () => void;
  openFind: () => void;
  openReplace: () => void;
  wrapSelection: (before: string, after?: string, placeholder?: string) => void;
  insertText: (text: string) => void;
  focus: () => void;
  scrollToRatio: (ratio: number) => void;
  getScrollRatio: () => number;
}

interface MarkdownEditorProps {
  tabId: string;
  value: string;
  themeConfig: ThemeConfig;
  onChange: (value: string) => void;
  onSave: () => void;
  onStatsChange: (stats: CursorStats) => void;
  onScrollRatio?: (ratio: number) => void;
}

const markdownHighlightStyle = HighlightStyle.define([
  {tag: t.heading1, color: 'var(--hl-title)', fontWeight: '700', fontSize: '1.15em'},
  {tag: t.heading2, color: 'var(--hl-title)', fontWeight: '700', fontSize: '1.08em'},
  {tag: t.heading3, color: 'var(--hl-title)', fontWeight: '600'},
  {tag: [t.heading4, t.heading5, t.heading6], color: 'var(--hl-title)', fontWeight: '600'},
  {tag: [t.keyword, t.operatorKeyword, t.modifier], color: 'var(--hl-keyword)', fontWeight: '500'},
  {tag: [t.string, t.special(t.string)], color: 'var(--hl-string)'},
  {tag: [t.number, t.bool, t.null], color: 'var(--hl-number)'},
  {tag: [t.comment, t.quote], color: 'var(--hl-comment)', fontStyle: 'italic'},
  {tag: [t.function(t.variableName), t.labelName], color: 'var(--hl-title)'},
  {tag: [t.attributeName, t.propertyName], color: 'var(--hl-attr)'},
  {tag: [t.typeName, t.className, t.tagName], color: 'var(--hl-type)'},
  {tag: t.link, color: 'var(--accent)', textDecoration: 'underline'},
  {tag: t.url, color: 'var(--accent)'},
  {tag: t.emphasis, fontStyle: 'italic'},
  {tag: t.strong, fontWeight: '700'},
  {tag: t.strikethrough, textDecoration: 'line-through'},
  {tag: t.monospace, color: 'var(--hl-string)'},
  {tag: [t.meta, t.processingInstruction], color: 'var(--hl-meta)'},
]);

function cutLineOrSelection(view: EditorView): boolean {
  const {state} = view;
  const hasSelection = state.selection.ranges.some((r) => !r.empty);
  if (hasSelection) {
    // Let native browser cut handle non-empty selection
    return false;
  }
  const range = state.selection.main;
  const line = state.doc.lineAt(range.head);
  const from = line.from;
  const to = line.to < state.doc.length ? line.to + 1 : line.to;
  const textToCopy = state.sliceDoc(from, to);

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(textToCopy).catch(() => {});
  }
  view.dispatch({
    changes: {from, to, insert: ''},
    userEvent: 'delete.cut',
    scrollIntoView: true,
  });
  return true;
}

function wrapWithMarkers(view: EditorView, before: string, after: string, placeholder: string): boolean {
  const {state} = view;
  const changes = state.changeByRange((range) => {
    const selected = state.sliceDoc(range.from, range.to);
    if (selected.length > 0) {
      const insert = `${before}${selected}${after}`;
      return {
        changes: {from: range.from, to: range.to, insert},
        range: EditorSelection.range(range.from + before.length, range.from + before.length + selected.length),
      };
    }
    const insert = `${before}${placeholder}${after}`;
    return {
      changes: {from: range.from, to: range.to, insert},
      range: EditorSelection.range(range.from + before.length, range.from + before.length + placeholder.length),
    };
  });
  view.dispatch(changes, {scrollIntoView: true, userEvent: 'input'});
  return true;
}

function openReplacePanel(view: EditorView): boolean {
  openSearchPanel(view);
  requestAnimationFrame(() => {
    const replaceInput = view.dom.querySelector<HTMLInputElement>('input[name="replace"]');
    if (replaceInput) {
      replaceInput.focus();
      replaceInput.select();
    } else {
      const searchInput = view.dom.querySelector<HTMLInputElement>('input[name="search"]');
      searchInput?.focus();
    }
  });
  return true;
}

export const MarkdownEditor = forwardRef<MarkdownEditorHandle, MarkdownEditorProps>(
  function MarkdownEditor(
    {tabId, value, themeConfig, onChange, onSave, onStatsChange, onScrollRatio},
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const viewRef = useRef<EditorView | null>(null);
    const statesCacheRef = useRef<Map<string, EditorState>>(new Map());
    const activeTabIdRef = useRef<string>(tabId);
    const ignoreScrollRef = useRef<boolean>(false);

    const onChangeRef = useRef(onChange);
    const onSaveRef = useRef(onSave);
    const onStatsRef = useRef(onStatsChange);
    const onScrollRef = useRef(onScrollRatio);

    onChangeRef.current = onChange;
    onSaveRef.current = onSave;
    onStatsRef.current = onStatsChange;
    onScrollRef.current = onScrollRatio;

    const wrapComp = useRef(new Compartment());
    const lineNumComp = useRef(new Compartment());
    const tabSizeComp = useRef(new Compartment());
    const fontComp = useRef(new Compartment());

    const emitStats = (state: EditorState) => {
      const main = state.selection.main;
      const line = state.doc.lineAt(main.head);
      onStatsRef.current({
        line: line.number,
        col: main.head - line.from + 1,
        selectionLength: Math.abs(main.to - main.from),
        lineCount: state.doc.lines,
        canUndo: undoDepth(state) > 0,
        canRedo: redoDepth(state) > 0,
      });
    };

    const buildFontTheme = (cfg: ThemeConfig) => {
      const scaledSize = Math.round(cfg.editorFontSize * ((cfg.editorZoom || 100) / 100) * 10) / 10;
      return EditorView.theme({
        '&': {
          fontSize: `${scaledSize}px`,
        },
        '.cm-content': {
          lineHeight: String(cfg.lineHeight),
          padding: '16px 0',
          caretColor: 'var(--accent)',
        },
        '.cm-line': {
          padding: '0 18px 0 12px',
        },
        '.cm-gutters': {
          fontSize: `${Math.max(10, scaledSize - 1.5)}px`,
        },
        '.cm-lineNumbers .cm-gutterElement': {
          padding: '0 10px 0 14px',
          minWidth: '40px',
        },
      });
    };

    const createEditorState = (docContent: string) =>
      EditorState.create({
        doc: docContent,
        extensions: [
          history(),
          drawSelection(),
          dropCursor(),
          EditorState.allowMultipleSelections.of(true),
          rectangularSelection(),
          crosshairCursor(),
          highlightSpecialChars(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          bracketMatching(),
          indentOnInput(),
          foldGutter(),
          search({top: true}),
          syntaxHighlighting(markdownHighlightStyle),
          markdown({base: markdownLanguage, codeLanguages: languages}),
          wrapComp.current.of(themeConfig.wordWrap ? EditorView.lineWrapping : []),
          lineNumComp.current.of(themeConfig.showLineNumbers ? lineNumbers() : []),
          tabSizeComp.current.of([
            EditorState.tabSize.of(themeConfig.tabSize),
            indentUnit.of(' '.repeat(themeConfig.tabSize)),
          ]),
          fontComp.current.of(buildFontTheme(themeConfig)),
          keymap.of([
            {key: 'Mod-s', preventDefault: true, run: () => (onSaveRef.current(), true)},
            {key: 'Mod-d', preventDefault: true, run: selectNextOccurrence},
            {key: 'Mod-h', preventDefault: true, run: openReplacePanel},
            {key: 'Mod-f', preventDefault: true, run: openSearchPanel},
            {key: 'Mod-x', run: cutLineOrSelection},
            {key: 'Mod-Shift-k', preventDefault: true, run: deleteLine},
            {key: 'Alt-ArrowUp', preventDefault: true, run: moveLineUp},
            {key: 'Alt-ArrowDown', preventDefault: true, run: moveLineDown},
            {key: 'Mod-/', preventDefault: true, run: toggleComment},
            {
              key: 'Mod-b',
              preventDefault: true,
              run: (v) => wrapWithMarkers(v, '**', '**', 'bold text'),
            },
            {
              key: 'Mod-i',
              preventDefault: true,
              run: (v) => wrapWithMarkers(v, '*', '*', 'italic text'),
            },
            {key: 'Tab', run: indentMore},
            {key: 'Shift-Tab', run: indentLess},
            {key: 'Mod-y', preventDefault: true, run: redo},
            ...searchKeymap,
            ...foldKeymap,
            ...historyKeymap,
            ...defaultKeymap,
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              const nextVal = update.state.doc.toString();
              onChangeRef.current(nextVal);
            }
            if (update.docChanged || update.selectionSet || update.transactions.length > 0) {
              emitStats(update.state);
            }
          }),
        ],
      });

    // Mount CodeMirror once
    useEffect(() => {
      if (!containerRef.current) return;
      const initialState = createEditorState(value);
      statesCacheRef.current.set(tabId, initialState);
      activeTabIdRef.current = tabId;

      const view = new EditorView({
        state: initialState,
        parent: containerRef.current,
      });
      viewRef.current = view;
      emitStats(initialState);

      const scroller = view.scrollDOM;
      const handleScroll = () => {
        if (ignoreScrollRef.current) return;
        const max = scroller.scrollHeight - scroller.clientHeight;
        if (max > 0 && onScrollRef.current) {
          onScrollRef.current(scroller.scrollTop / max);
        }
      };
      scroller.addEventListener('scroll', handleScroll, {passive: true});

      return () => {
        scroller.removeEventListener('scroll', handleScroll);
        view.destroy();
        viewRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Switch cached EditorState when tabId changes (preserves per-tab Undo/Redo & cursor!)
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      if (activeTabIdRef.current === tabId) return;

      // Save outgoing tab state
      statesCacheRef.current.set(activeTabIdRef.current, view.state);

      // Restore incoming tab state or create fresh one
      const cached = statesCacheRef.current.get(tabId);
      let nextState: EditorState;
      if (cached && cached.doc.toString() === value) {
        nextState = cached;
      } else {
        nextState = createEditorState(value);
        statesCacheRef.current.set(tabId, nextState);
      }

      activeTabIdRef.current = tabId;
      view.setState(nextState);
      emitStats(nextState);
      // Re-apply current theme compartments in case settings changed while on another tab
      view.dispatch({
        effects: [
          wrapComp.current.reconfigure(themeConfig.wordWrap ? EditorView.lineWrapping : []),
          lineNumComp.current.reconfigure(themeConfig.showLineNumbers ? lineNumbers() : []),
          tabSizeComp.current.reconfigure([
            EditorState.tabSize.of(themeConfig.tabSize),
            indentUnit.of(' '.repeat(themeConfig.tabSize)),
          ]),
          fontComp.current.reconfigure(buildFontTheme(themeConfig)),
        ],
      });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tabId]);

    // Sync external document updates (e.g., History restore or Local file reload on same tab)
    useEffect(() => {
      const view = viewRef.current;
      if (!view || activeTabIdRef.current !== tabId) return;
      const currentDoc = view.state.doc.toString();
      if (currentDoc !== value) {
        view.dispatch({
          changes: {from: 0, to: currentDoc.length, insert: value},
        });
      }
    }, [value, tabId]);

    // Live reconfigure editor preferences
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      view.dispatch({
        effects: [
          wrapComp.current.reconfigure(themeConfig.wordWrap ? EditorView.lineWrapping : []),
          lineNumComp.current.reconfigure(themeConfig.showLineNumbers ? lineNumbers() : []),
          tabSizeComp.current.reconfigure([
            EditorState.tabSize.of(themeConfig.tabSize),
            indentUnit.of(' '.repeat(themeConfig.tabSize)),
          ]),
          fontComp.current.reconfigure(buildFontTheme(themeConfig)),
        ],
      });
    }, [
      themeConfig.wordWrap,
      themeConfig.showLineNumbers,
      themeConfig.tabSize,
      themeConfig.editorFontSize,
      themeConfig.lineHeight,
      themeConfig.editorZoom,
    ]);

    useImperativeHandle(ref, () => ({
      undo: () => {
        if (viewRef.current) {
          undo(viewRef.current);
          viewRef.current.focus();
        }
      },
      redo: () => {
        if (viewRef.current) {
          redo(viewRef.current);
          viewRef.current.focus();
        }
      },
      openFind: () => {
        if (viewRef.current) {
          openSearchPanel(viewRef.current);
        }
      },
      openReplace: () => {
        if (viewRef.current) {
          openReplacePanel(viewRef.current);
        }
      },
      wrapSelection: (before: string, after = before, placeholder = 'text') => {
        if (viewRef.current) {
          wrapWithMarkers(viewRef.current, before, after, placeholder);
          viewRef.current.focus();
        }
      },
      insertText: (text: string) => {
        const view = viewRef.current;
        if (!view) return;
        const {from, to} = view.state.selection.main;
        view.dispatch({
          changes: {from, to, insert: text},
          selection: {anchor: from + text.length},
          scrollIntoView: true,
        });
        view.focus();
      },
      focus: () => {
        viewRef.current?.focus();
      },
      scrollToRatio: (ratio: number) => {
        const view = viewRef.current;
        if (!view) return;
        const scroller = view.scrollDOM;
        const max = scroller.scrollHeight - scroller.clientHeight;
        if (max <= 0) return;
        ignoreScrollRef.current = true;
        scroller.scrollTop = ratio * max;
        requestAnimationFrame(() => {
          ignoreScrollRef.current = false;
        });
      },
      getScrollRatio: () => {
        const view = viewRef.current;
        if (!view) return 0;
        const scroller = view.scrollDOM;
        const max = scroller.scrollHeight - scroller.clientHeight;
        return max > 0 ? scroller.scrollTop / max : 0;
      },
    }));

    return (
      <div
        ref={containerRef}
        className="h-full w-full overflow-hidden bg-[var(--editor-bg)]"
        aria-label="Markdown Editor"
      />
    );
  }
);
