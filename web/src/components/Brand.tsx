import type { ReactNode } from 'react';

/**
 * Marque « Relais Diaspora » reprise de la maquette Figma :
 * carré encre arrondi contenant le sigle doré (arches), suivi du
 * wordmark Manrope ExtraBold.
 */

export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-[7px] bg-ink-900 p-1.5 ${className}`}
    >
      <img src="/img/logo-brand.svg" alt="" width={21} height={21} className="block size-[21px]" />
    </span>
  );
}

interface BrandLogoProps {
  /** 'light' = texte clair sur fond sombre (pied de page) */
  tone?: 'default' | 'light';
  className?: string;
  children?: ReactNode;
}

export function BrandLogo({ tone = 'default', className = '', children }: BrandLogoProps) {
  const textColor = tone === 'light' ? 'text-white' : 'text-ink-900';
  return (
    <span className={`inline-flex items-center gap-[9px] font-display text-[19px] font-extrabold leading-[1.09] ${textColor} ${className}`}>
      <BrandMark />
      {children ?? 'Relais Diaspora'}
    </span>
  );
}
