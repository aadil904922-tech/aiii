import React, { useState } from 'react';
import { BookOpen, Bot, Cpu, FileText, Sparkles } from 'lucide-react';
import type { StudyEngineId } from '../lib/studyModels';

export const GRAPHIC_ASSETS = {
  heroDesk: '/src/assets/images/robotics_dark_hero_1797236933496.jpg',
  roboticsLab: '/src/assets/images/robotics_lab_blueprint_1797236932949.jpg',
  pdfStudio: '/src/assets/images/pdf_studio_visual_1797236462070.jpg',
  enginesPrism: '/src/assets/images/robotics_dark_prism_1797236934706.jpg',
  studyLibrary: '/src/assets/images/study_library_banner_1797236464431.jpg',
} as const;

interface VisualBannerProps {
  src: string;
  alt: string;
  caption?: string;
  fallbackTitle: string;
  fallbackKind?: 'desk' | 'robotics' | 'pdf' | 'engines' | 'library';
  className?: string;
}

export const VisualBanner: React.FC<VisualBannerProps> = ({
  src,
  alt,
  caption,
  fallbackTitle,
  fallbackKind = 'desk',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  const FallbackIcon =
    fallbackKind === 'robotics'
      ? Bot
      : fallbackKind === 'pdf'
      ? FileText
      : fallbackKind === 'engines'
      ? Cpu
      : fallbackKind === 'library'
      ? BookOpen
      : Sparkles;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 ${className}`}
    >
      {failed ? (
        <div className="flex h-full min-h-[180px] w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-blue-50 via-slate-100 to-sky-50 dark:from-slate-900 dark:via-slate-800 dark:to-blue-950/50 p-6 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600/10 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
            <FallbackIcon className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {fallbackTitle}
          </p>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      )}

      {caption && !failed && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent px-4 pb-3 pt-8">
          <p className="text-xs font-medium text-white/95">{caption}</p>
        </div>
      )}
    </div>
  );
};

/**
 * Crisp inline Robotics & Engineering SVG diagrams for the 4 Quick Study Prompt cards.
 */
export const SubjectDiagramSvg: React.FC<{ subject: string }> = ({ subject }) => {
  if (subject === 'Robotics Kinematics') {
    return (
      <svg
        viewBox="0 0 180 72"
        fill="none"
        aria-hidden="true"
        className="h-14 w-full rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-100 dark:border-slate-800"
      >
        <path d="M24 58H156" stroke="currentColor" strokeOpacity="0.24" strokeWidth="1.2" />
        <rect x="34" y="52" width="22" height="6" rx="1.5" fill="#3B82F6" fillOpacity="0.35" stroke="#3B82F6" strokeWidth="1.2" />
        <path d="M45 52L86 24L132 34" stroke="#3B82F6" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M62 52A17 17 0 0 0 56 44" stroke="#10B981" strokeWidth="1.4" />
        <circle cx="45" cy="52" r="4" fill="#0F172A" stroke="#3B82F6" strokeWidth="1.8" />
        <circle cx="86" cy="24" r="4" fill="#0F172A" stroke="#3B82F6" strokeWidth="1.8" />
        <circle cx="132" cy="34" r="3.5" fill="#10B981" />
        <path d="M132 34L142 29M132 34L142 39" stroke="#10B981" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (subject === 'Arduino & ESP32') {
    return (
      <svg
        viewBox="0 0 180 72"
        fill="none"
        aria-hidden="true"
        className="h-14 w-full rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-100 dark:border-slate-800"
      >
        <rect x="64" y="18" width="52" height="36" rx="5" fill="#2563EB" fillOpacity="0.14" stroke="#3B82F6" strokeWidth="1.6" />
        <path d="M52 25H64M52 36H64M52 47H64M116 25H128M116 36H128M116 47H128" stroke="#60A5FA" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M74 42V30H82V42H90V30H98V42H106" stroke="#10B981" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="38" cy="36" r="5" stroke="#38BDF8" strokeWidth="1.5" />
        <path d="M43 36H52" stroke="#38BDF8" strokeWidth="1.4" strokeDasharray="2 2" />
        <circle cx="142" cy="36" r="5" fill="#10B981" fillOpacity="0.2" stroke="#10B981" strokeWidth="1.5" />
        <path d="M128 36H137" stroke="#10B981" strokeWidth="1.4" strokeDasharray="2 2" />
      </svg>
    );
  }

  if (subject === 'Control Systems') {
    return (
      <svg
        viewBox="0 0 180 72"
        fill="none"
        aria-hidden="true"
        className="h-14 w-full rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-100 dark:border-slate-800"
      >
        <path d="M22 56H160" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.2" />
        <path d="M26 14V58" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.2" />
        <path d="M26 28H158" stroke="#10B981" strokeOpacity="0.55" strokeWidth="1.3" strokeDasharray="4 3" />
        <path
          d="M26 56C40 56 44 16 58 18C70 20 74 36 88 31C100 26 112 29 128 28H156"
          stroke="#3B82F6"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="58" cy="18" r="3" fill="#38BDF8" />
        <circle cx="136" cy="28" r="3" fill="#10B981" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 180 72"
      fill="none"
      aria-hidden="true"
      className="h-14 w-full rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-100 dark:border-slate-800"
    >
      <circle cx="62" cy="36" r="24" stroke="#3B82F6" strokeOpacity="0.28" strokeWidth="1.2" />
      <circle cx="62" cy="36" r="14" stroke="#3B82F6" strokeOpacity="0.45" strokeWidth="1.2" />
      <path d="M62 36L82 22" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
      <circle cx="62" cy="36" r="3.5" fill="#3B82F6" />
      <circle cx="80" cy="24" r="3" fill="#10B981" />
      <path d="M98 24H148M98 36H136M98 48H152" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="148" cy="24" r="3" fill="#3B82F6" />
      <circle cx="136" cy="36" r="3" fill="#38BDF8" />
      <circle cx="152" cy="48" r="3" fill="#10B981" />
    </svg>
  );
};

/**
 * Minimal geometric prism/signal emblem for each AI Engine card.
 */
export const EngineEmblemSvg: React.FC<{ engineId: StudyEngineId }> = ({ engineId }) => {
  switch (engineId) {
    case 'lulla-gemini':
      return (
        <svg viewBox="0 0 36 36" fill="none" aria-hidden="true" className="h-9 w-9 shrink-0">
          <rect width="36" height="36" rx="10" fill="#2563EB" fillOpacity="0.14" />
          <path d="M18 7L27 18L18 29L9 18L18 7Z" stroke="#3B82F6" strokeWidth="1.8" />
          <circle cx="18" cy="18" r="3.2" fill="#3B82F6" />
        </svg>
      );
    case 'gpt6-astra':
      return (
        <svg viewBox="0 0 36 36" fill="none" aria-hidden="true" className="h-9 w-9 shrink-0">
          <rect width="36" height="36" rx="10" fill="#0284C7" fillOpacity="0.14" />
          <circle cx="18" cy="18" r="8.5" stroke="#38BDF8" strokeWidth="1.8" />
          <path d="M18 9.5V26.5M9.5 18H26.5" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'claude-deep':
      return (
        <svg viewBox="0 0 36 36" fill="none" aria-hidden="true" className="h-9 w-9 shrink-0">
          <rect width="36" height="36" rx="10" fill="#4F46E5" fillOpacity="0.14" />
          <rect x="9" y="10" width="18" height="4" rx="2" fill="#818CF8" />
          <rect x="9" y="16.5" width="14" height="3.5" rx="1.75" fill="#818CF8" fillOpacity="0.7" />
          <rect x="9" y="22.5" width="10" height="3.5" rx="1.75" fill="#818CF8" fillOpacity="0.45" />
        </svg>
      );
    case 'open-stem':
      return (
        <svg viewBox="0 0 36 36" fill="none" aria-hidden="true" className="h-9 w-9 shrink-0">
          <rect width="36" height="36" rx="10" fill="#059669" fillOpacity="0.14" />
          <path d="M14 13L9 18L14 23M22 13L27 18L22 23M19.5 11L16.5 25" stroke="#10B981" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'flash-lite':
    default:
      return (
        <svg viewBox="0 0 36 36" fill="none" aria-hidden="true" className="h-9 w-9 shrink-0">
          <rect width="36" height="36" rx="10" fill="#D97706" fillOpacity="0.15" />
          <path d="M19.5 8L11.5 19.5H18L16.5 28L24.5 16.5H18L19.5 8Z" stroke="#F59E0B" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
  }
};
