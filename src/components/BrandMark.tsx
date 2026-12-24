import { useState } from 'react';
import { useApp } from '../context/AppContext';

export const DEFAULT_SMIT_LOGO_PATH = '/assets/aistudio/images__1__e3bb5b6e.png';

interface BrandMarkProps {
  compact?: boolean;
  onDark?: boolean;
}

/**
 * Displays the official Saylani Mass IT Training (SMIT) logo provided by the project owner,
 * or a replacement logo uploaded through Admin -> System Settings.
 */
export function BrandMark({ compact = false, onDark = false }: BrandMarkProps) {
  const { config } = useApp();
  const [imgFailed, setImgFailed] = useState(false);

  const logoSrc = config?.settings.logoUrl || DEFAULT_SMIT_LOGO_PATH;

  if (!imgFailed) {
    return (
      <span
        className={`inline-flex items-center whitespace-nowrap shrink-0 overflow-hidden rounded-md ${
          onDark ? 'bg-white px-2.5 py-1 shadow-sm' : 'dark:bg-white dark:px-2 dark:py-0.5'
        }`}
      >
        <img
          src={logoSrc}
          alt="Saylani Mass IT Training (SMIT) Official Logo"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`object-cover object-center ${
            compact ? 'h-9 w-[112px]' : 'h-11 w-[138px]'
          }`}
        />
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      <span
        className={`inline-flex items-center justify-center rounded-md font-display font-bold tracking-tight ${
          compact ? 'h-7 w-7 text-[11px]' : 'h-8 w-8 text-xs'
        } ${onDark ? 'bg-white text-smit-700' : 'bg-smit-600 text-white'}`}
        aria-hidden="true"
      >
        SM
      </span>
      <span
        className={`font-display font-bold tracking-tight ${compact ? 'text-base' : 'text-lg'} ${
          onDark ? 'text-white' : 'text-slate-900 dark:text-slate-100'
        }`}
      >
        Saylani SCMS
      </span>
    </span>
  );
}
