import {Download} from 'lucide-react';
import {useState} from 'react';
import {usePWAInstall} from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-2.5 py-1 text-xs font-medium text-primary hover:bg-elevated transition-colors cursor-pointer whitespace-nowrap shrink-0"
        title="Install app for full offline access"
      >
        <Download className="h-3.5 w-3.5 text-accent" />
        Install
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-md border border-theme bg-canvas px-2.5 py-1 text-xs font-medium text-secondary hover:bg-elevated hover:text-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Install iOS
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-lg border border-theme bg-surface p-5 text-primary"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-sm font-semibold">Install MarkDock on iPhone / iPad</h3>
              <p className="mt-2 text-xs leading-relaxed text-secondary">
                1. Tap the <strong>Share</strong> button in the Safari toolbar.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-md bg-accent py-2 text-xs font-medium text-white hover:bg-accent-hover transition-colors cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
