import React, { useState } from 'react';
import { Download, FileText, MessageSquare, Search, Trash2 } from 'lucide-react';
import {
  getEngineProfile,
  type ChatSession,
  type SolvedPdfDocument,
} from '../lib/studyModels';
import { createFreshSolutionPdf, triggerPdfDownload } from '../lib/pdfGenerator';
import { exportWorkspaceBackup } from '../lib/storage';
import { GRAPHIC_ASSETS, VisualBanner } from './StudyGraphics';

interface StudyLibraryViewProps {
  sessions: ChatSession[];
  solvedPdfs: SolvedPdfDocument[];
  onOpenChat: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onOpenPdf: (doc: SolvedPdfDocument) => void;
  onDeletePdf: (id: string) => void;
}

export const StudyLibraryView: React.FC<StudyLibraryViewProps> = ({
  sessions,
  solvedPdfs,
  onOpenChat,
  onDeleteChat,
  onOpenPdf,
  onDeletePdf,
}) => {
  const [filter, setFilter] = useState<'all' | 'pdfs' | 'chats'>('all');
  const [query, setQuery] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredPdfs = solvedPdfs.filter(
    (doc) =>
      !normalizedQuery ||
      doc.title.toLowerCase().includes(normalizedQuery) ||
      doc.subject.toLowerCase().includes(normalizedQuery) ||
      doc.sourceFileName.toLowerCase().includes(normalizedQuery)
  );

  const filteredChats = sessions.filter(
    (chat) =>
      !normalizedQuery ||
      chat.title.toLowerCase().includes(normalizedQuery) ||
      chat.messages.some((m) => m.content.toLowerCase().includes(normalizedQuery))
  );

  const handleDirectPdfDownload = async (doc: SolvedPdfDocument) => {
    setDownloadingId(doc.id);
    try {
      const bytes = await createFreshSolutionPdf(doc);
      const slug = doc.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 44);
      triggerPdfDownload(bytes, `lulla-ai-${slug || 'solutions'}.pdf`);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleExportJsonBackup = () => {
    const json = exportWorkspaceBackup(sessions, solvedPdfs);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lulla-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const showPdfs = filter === 'all' || filter === 'pdfs';
  const showChats = filter === 'all' || filter === 'chats';

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="lg:col-span-7 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-blue-700 dark:text-blue-400">
              Personal Study Archive · Stored Locally
            </p>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
              Study Library
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 tabular-nums">
              {solvedPdfs.length} Solved PDFs · {sessions.length} Saved Study Chats. Reopen any
              solution sheet, download clean A4 PDFs again, or export a full JSON backup anytime.
            </p>
          </div>

          <div>
            <button
              type="button"
              onClick={handleExportJsonBackup}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON Backup
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <VisualBanner
            src={GRAPHIC_ASSETS.studyLibrary}
            alt="Sunlit birch wood academic study shelf with organized cobalt blue and alabaster notebooks"
            fallbackTitle="Lulla AI Study Archive"
            fallbackKind="library"
            className="aspect-[16/9] lg:aspect-auto lg:h-full lg:min-h-[168px]"
          />
        </div>
      </div>

      {/* Filter & Search bar */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1 self-start">
          {(
            [
              ['all', 'All Items'],
              ['pdfs', 'Solved PDFs'],
              ['chats', 'Study Chats'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filter === id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="relative flex-1 sm:max-w-xs">
          <span className="sr-only">Search study library</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, topics, or PDFs..."
            className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
          />
        </label>
      </div>

      <div className="mt-6 space-y-8">
        {showPdfs && (
          <section>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Solved Study PDFs ({filteredPdfs.length})
            </h2>
            {filteredPdfs.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-500 dark:text-slate-400">
                No solved PDFs saved yet. Solve a worksheet or create a new study sheet in PDF
                Studio to see it here.
              </div>
            ) : (
              <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                {filteredPdfs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenPdf(doc)}
                      className="flex items-start gap-3 text-left min-w-0 flex-1"
                    >
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {doc.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {doc.subject} · {doc.questions.length} questions ·{' '}
                          {new Date(doc.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDirectPdfDownload(doc)}
                        disabled={downloadingId === doc.id}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {downloadingId === doc.id ? 'Building...' : 'Download PDF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePdf(doc.id)}
                        aria-label={`Delete PDF ${doc.title}`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {showChats && (
          <section>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Saved Study Chats ({filteredChats.length})
            </h2>
            {filteredChats.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-500 dark:text-slate-400">
                No study chats saved yet. Ask your first question in Ask &amp; Solve.
              </div>
            ) : (
              <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                {filteredChats.map((chat) => (
                  <div
                    key={chat.id}
                    className="flex items-center justify-between gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenChat(chat.id)}
                      className="flex items-center gap-3 text-left min-w-0 flex-1"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <MessageSquare className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {chat.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {getEngineProfile(chat.engineId).name} · {chat.messages.length} messages ·{' '}
                          {new Date(chat.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteChat(chat.id)}
                      aria-label={`Delete chat ${chat.title}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
};
