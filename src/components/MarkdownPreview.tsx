import {forwardRef, useImperativeHandle, useMemo, useRef} from 'react';
import {ThemeConfig} from '../types/workspace';
import {renderMarkdownToSafeHtml} from '../utils/markdown';
import {PlantUmlConfig} from '../utils/plantuml';

export interface MarkdownPreviewHandle {
  scrollToRatio: (ratio: number) => void;
}

interface MarkdownPreviewProps {
  content: string;
  themeConfig: ThemeConfig;
  plantUmlConfig?: PlantUmlConfig;
  onScrollRatio?: (ratio: number) => void;
}

const FONT_FAMILY_MAP = {
  sans: 'var(--font-sans)',
  serif: 'var(--font-serif)',
  mono: 'var(--font-mono)',
} as const;

export const MarkdownPreview = forwardRef<MarkdownPreviewHandle, MarkdownPreviewProps>(
  function MarkdownPreview({content, themeConfig, plantUmlConfig, onScrollRatio}, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const ignoreScrollRef = useRef(false);

    const renderedHtml = useMemo(
      () => renderMarkdownToSafeHtml(content, plantUmlConfig),
      [content, plantUmlConfig]
    );

    useImperativeHandle(ref, () => ({
      scrollToRatio: (ratio: number) => {
        const el = containerRef.current;
        if (!el) return;
        const max = el.scrollHeight - el.clientHeight;
        if (max <= 0) return;
        ignoreScrollRef.current = true;
        el.scrollTop = ratio * max;
        requestAnimationFrame(() => {
          ignoreScrollRef.current = false;
        });
      },
    }));

    const handleScroll = () => {
      if (ignoreScrollRef.current || !onScrollRatio || !containerRef.current) return;
      const el = containerRef.current;
      const max = el.scrollHeight - el.clientHeight;
      if (max > 0) {
        onScrollRatio(el.scrollTop / max);
      }
    };

    const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement;

      // Toggle PlantUML Diagram <-> Source view
      const toggleBtn = target.closest<HTMLButtonElement>('.plantuml-toggle-btn');
      if (toggleBtn) {
        const wrapper = toggleBtn.closest('.plantuml-wrapper');
        const sourceEl = wrapper?.querySelector('.plantuml-source');
        if (sourceEl) {
          const isHidden = sourceEl.classList.toggle('hidden');
          toggleBtn.textContent = isHidden ? 'Source' : 'Hide Source';
        }
        return;
      }

      // Copy code / PlantUML source button
      const btn = target.closest<HTMLButtonElement>('.code-copy-btn');
      if (!btn) return;
      const encoded = btn.getAttribute('data-code') || '';
      try {
        const code = decodeURIComponent(encoded);
        navigator.clipboard?.writeText(code).catch(() => {});
        const orig = btn.textContent;
        btn.textContent = 'Copied';
        btn.disabled = true;
        window.setTimeout(() => {
          btn.textContent = orig || 'Copy';
          btn.disabled = false;
        }, 1200);
      } catch {
        // ignore decode errors
      }
    };

    // Safe error handler for unreachable self-hosted PlantUML server (no inline onerror)
    const handleErrorCapture = (e: React.SyntheticEvent<HTMLDivElement>) => {
      const img = e.target as HTMLElement;
      if (!img.classList?.contains('plantuml-img')) return;
      img.classList.add('hidden');
      const wrapper = img.closest('.plantuml-wrapper');
      wrapper?.querySelector('.plantuml-error')?.classList.remove('hidden');
      wrapper?.querySelector('.plantuml-source')?.classList.remove('hidden');
    };

    return (
      <div
        ref={containerRef}
        onScroll={handleScroll}
        onClick={handleClick}
        onErrorCapture={handleErrorCapture}
        className="h-full w-full overflow-y-auto bg-canvas px-6 py-6 md:px-9 md:py-7"
        aria-label="Markdown Preview"
      >
        {content.trim().length === 0 ? (
          <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-center text-muted">
            <p className="text-sm font-medium text-secondary">Preview is empty</p>
            <p className="mt-1 text-xs">
              Start typing in the editor or load a local <span className="font-mono">.md</span> file from your computer.
            </p>
          </div>
        ) : (
          <article
            className="md-prose"
            style={{
              fontSize: `${Math.round(themeConfig.previewFontSize * ((themeConfig.previewZoom || 100) / 100) * 10) / 10}px`,
              lineHeight: themeConfig.lineHeight,
              fontFamily: FONT_FAMILY_MAP[themeConfig.previewFontFamily],
            }}
            dangerouslySetInnerHTML={{__html: renderedHtml}}
          />
        )}
      </div>
    );
  }
);
