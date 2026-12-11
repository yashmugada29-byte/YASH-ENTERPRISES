import { Moon, Sun } from 'lucide-react';
import { BRAND_THEMES, useTheme } from '../lib/theme';

interface ThemeControlsProps {
  compact?: boolean;
}

export function ThemeControls({ compact = false }: ThemeControlsProps) {
  const { mode, brandTheme, toggleMode, setBrandTheme } = useTheme();

  return (
    <div className={`flex flex-wrap items-center gap-2 ${compact ? '' : 'gap-3'}`}>
      {/* Light / Dark Toggle */}
      <button
        type="button"
        onClick={toggleMode}
        aria-label={mode === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {mode === 'light' ? (
          <>
            <Moon className="w-3.5 h-3.5" />
            Dark
          </>
        ) : (
          <>
            <Sun className="w-3.5 h-3.5" />
            Light
          </>
        )}
      </button>

      {/* Brand Color Accent Picker */}
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg"
        role="radiogroup"
        aria-label="Select accent color theme"
      >
        {!compact && (
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1 whitespace-nowrap">
            Theme
          </span>
        )}
        {BRAND_THEMES.map((t) => {
          const selected = brandTheme === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={t.label}
              title={t.label}
              onClick={() => setBrandTheme(t.id)}
              className={`w-4 h-4 rounded-full transition-transform cursor-pointer ${
                selected
                  ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-800 scale-110'
                  : 'opacity-75 hover:opacity-100'
              }`}
              style={{ backgroundColor: t.swatch }}
            />
          );
        })}
      </div>
    </div>
  );
}
