import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Cpu,
  Download,
  FileText,
  Menu,
  MessageSquare,
  WifiOff,
} from 'lucide-react';
import {
  deriveSessionTitle,
  type AttachmentItem,
  type ChatMessage,
  type ChatSession,
  type RoboticsBlueprint,
  type SolvedPdfDocument,
  type StudyEngineId,
  type StudyLanguage,
} from './lib/studyModels';
import {
  loadChatSessions,
  loadPreferences,
  loadRoboticsBlueprints,
  loadSolvedPdfs,
  saveChatSessions,
  savePreferences,
  saveRoboticsBlueprints,
  saveSolvedPdfs,
} from './lib/storage';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { StudyChatView } from './components/StudyChatView';
import { RoboticsLabView } from './components/RoboticsLabView';
import { PdfStudioView } from './components/PdfStudioView';
import { StudyLibraryView } from './components/StudyLibraryView';
import { EnginesView } from './components/EnginesView';
import { InstallAppModal } from './components/InstallAppModal';

type ActiveTab = 'chat' | 'robotics' | 'pdf' | 'library' | 'engines';

export default function App() {
  const initialPrefs = loadPreferences();
  const [activeTab, setActiveTab] = useState<ActiveTab>('chat');
  const [theme, setTheme] = useState<'light' | 'dark'>(initialPrefs.theme);
  const [engineId, setEngineId] = useState<StudyEngineId>(initialPrefs.engineId);
  const [language, setLanguage] = useState<StudyLanguage>(initialPrefs.language);

  const [sessions, setSessions] = useState<ChatSession[]>(() => loadChatSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    const saved = loadChatSessions();
    return saved[0]?.id ?? null;
  });

  const [solvedPdfs, setSolvedPdfs] = useState<SolvedPdfDocument[]>(() => loadSolvedPdfs());
  const [activePdfDoc, setActivePdfDoc] = useState<SolvedPdfDocument | null>(
    () => loadSolvedPdfs()[0] ?? null
  );
  const [blueprints, setBlueprints] = useState<RoboticsBlueprint[]>(() =>
    loadRoboticsBlueprints()
  );

  const [isStreaming, setIsStreaming] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const isOnline = useOnlineStatus();
  const { canPromptNative, isInstalled, isIOS, triggerNativeInstall } = usePWAInstall();

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    savePreferences({ theme, engineId, language });
  }, [theme, engineId, language]);

  useEffect(() => {
    saveChatSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    saveSolvedPdfs(solvedPdfs);
  }, [solvedPdfs]);

  useEffect(() => {
    saveRoboticsBlueprints(blueprints);
  }, [blueprints]);

  const handleNewSession = () => {
    setActiveSessionId(null);
    setActiveTab('chat');
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      if (activeSessionId === id) {
        setActiveSessionId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  };

  const handleSendMessage = async (text: string, attachments: AttachmentItem[]) => {
    const now = Date.now();
    const userMessage: ChatMessage = {
      id: `u-${now}`,
      role: 'user',
      content: text || `Please analyze and solve the attached ${attachments.length === 1 ? 'file' : 'files'}.`,
      timestamp: now,
      attachments: attachments.map((a) => ({
        id: a.id,
        name: a.name,
        mimeType: a.mimeType,
        size: a.size,
        previewUrl: a.previewUrl,
      })),
    };

    const assistantMessageId = `a-${now + 1}`;
    const placeholderAssistant: ChatMessage = {
      id: assistantMessageId,
      role: 'assistant',
      content: '',
      engineId,
      timestamp: now + 1,
    };

    let targetSessionId = activeSessionId;
    let historyForApi: Array<{ role: 'user' | 'assistant'; content: string }> = [];

    if (!targetSessionId) {
      targetSessionId = `chat-${now}`;
      const newSession: ChatSession = {
        id: targetSessionId,
        title: deriveSessionTitle(text, attachments.map((a) => a.name)),
        engineId,
        language,
        messages: [userMessage, placeholderAssistant],
        updatedAt: now,
      };
      setSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(targetSessionId);
    } else {
      const existing = sessions.find((s) => s.id === targetSessionId);
      historyForApi = (existing?.messages ?? [])
        .filter((m) => !m.error && m.content.trim())
        .map((m) => ({ role: m.role, content: m.content }));

      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                engineId,
                language,
                updatedAt: now,
                messages: [...s.messages, userMessage, placeholderAssistant],
              }
            : s
        )
      );
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);

    const updateAssistantMessage = (updater: (msg: ChatMessage) => ChatMessage) => {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                updatedAt: Date.now(),
                messages: s.messages.map((m) => (m.id === assistantMessageId ? updater(m) : m)),
              }
            : s
        )
      );
    };

    try {
      const response = await fetch('/api/study/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          engineId,
          language,
          history: historyForApi,
          message: text,
          attachments: attachments.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            base64Data: a.base64Data,
          })),
        }),
      });

      if (!response.ok || !response.body) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const evt of events) {
          const line = evt.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          const payload = JSON.parse(jsonStr) as { text?: string; error?: string; done?: boolean };
          if (payload.error) {
            throw new Error(payload.error);
          }
          if (payload.text) {
            accumulated += payload.text;
            updateAssistantMessage((m) => ({ ...m, content: accumulated }));
          }
        }
      }

      if (!accumulated.trim()) {
        updateAssistantMessage((m) => ({
          ...m,
          content: 'No answer was returned. Please try phrasing your question again.',
          error: true,
        }));
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        updateAssistantMessage((m) => ({
          ...m,
          content: m.content || 'Generation stopped.',
        }));
      } else {
        const message =
          err instanceof Error ? err.message : 'Unable to reach Lulla AI right now.';
        updateAssistantMessage((m) => ({
          ...m,
          content: message,
          error: true,
        }));
      }
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleDocumentCreated = (doc: SolvedPdfDocument) => {
    setSolvedPdfs((prev) => [doc, ...prev]);
    setActivePdfDoc(doc);
  };

  const handleUpdateDocument = (updated: SolvedPdfDocument) => {
    setActivePdfDoc(updated);
    setSolvedPdfs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
  };

  const handleDeletePdf = (id: string) => {
    setSolvedPdfs((prev) => {
      const next = prev.filter((d) => d.id !== id);
      if (activePdfDoc?.id === id) {
        setActivePdfDoc(next[0] ?? null);
      }
      return next;
    });
  };

  const handleSaveBlueprint = (bp: RoboticsBlueprint) => {
    setBlueprints((prev) => [bp, ...prev.filter((item) => item.id !== bp.id)]);
  };

  const navItems: Array<{ id: ActiveTab; label: string; shortLabel: string }> = [
    { id: 'chat', label: 'Ask & Solve', shortLabel: 'Solve' },
    { id: 'robotics', label: 'Robotics Lab', shortLabel: 'Robotics' },
    { id: 'pdf', label: 'PDF Studio', shortLabel: 'PDFs' },
    { id: 'library', label: 'Study Library', shortLabel: 'Library' },
    { id: 'engines', label: 'AI Engines', shortLabel: 'Engines' },
  ];

  const handlePrimaryInstallClick = () => {
    setInstallModalOpen(true);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 flex h-[52px] md:h-[60px] items-center justify-between gap-8 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-4 sm:px-6">
        {/* Zone 1: Brand wordmark (+ mobile history button when on chat) */}
        <div className="flex items-center gap-2 shrink-0">
          {activeTab === 'chat' && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open study history"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('chat');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Lulla AI
          </a>
        </div>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-blue-700 dark:text-blue-400 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-blue-600 dark:bg-blue-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          {!isInstalled ? (
            <button
              type="button"
              onClick={handlePrimaryInstallClick}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Get APK
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNewSession}
              className="inline-flex min-h-[38px] items-center rounded-lg bg-slate-900 dark:bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              New Study
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-14 md:pb-0">
        {activeTab === 'chat' && (
          <StudyChatView
            sessions={sessions}
            activeSessionId={activeSessionId}
            engineId={engineId}
            language={language}
            theme={theme}
            mobileDrawerOpen={mobileDrawerOpen}
            onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onChangeEngine={setEngineId}
            onChangeLanguage={setLanguage}
            onSelectSession={setActiveSessionId}
            onNewSession={handleNewSession}
            onDeleteSession={handleDeleteSession}
            onSendMessage={handleSendMessage}
            onStopStreaming={handleStopStreaming}
            isStreaming={isStreaming}
            onOpenPdfStudio={() => setActiveTab('pdf')}
            onOpenRoboticsLab={() => setActiveTab('robotics')}
          />
        )}

        {activeTab === 'robotics' && (
          <RoboticsLabView
            defaultEngineId={engineId}
            defaultLanguage={language}
            savedBlueprints={blueprints}
            onSaveBlueprint={handleSaveBlueprint}
          />
        )}

        {activeTab === 'pdf' && (
          <PdfStudioView
            defaultEngineId={engineId}
            defaultLanguage={language}
            activeDocument={activePdfDoc}
            onDocumentCreated={handleDocumentCreated}
            onUpdateDocument={handleUpdateDocument}
          />
        )}

        {activeTab === 'library' && (
          <StudyLibraryView
            sessions={sessions}
            solvedPdfs={solvedPdfs}
            onOpenChat={(id) => {
              setActiveSessionId(id);
              setActiveTab('chat');
            }}
            onDeleteChat={handleDeleteSession}
            onOpenPdf={(doc) => {
              setActivePdfDoc(doc);
              setActiveTab('pdf');
            }}
            onDeletePdf={handleDeletePdf}
          />
        )}

        {activeTab === 'engines' && (
          <EnginesView
            activeEngineId={engineId}
            onSelectEngine={(id, openChat) => {
              setEngineId(id);
              if (openChat) setActiveTab('chat');
            }}
          />
        )}
      </main>

      {/* Compact Mobile Bottom Navigation Bar (56px height + 52px header = 108px < 15% of 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-14 grid-cols-5 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pb-safe md:hidden"
      >
        {(
          [
            { id: 'chat', label: 'Solve', Icon: MessageSquare },
            { id: 'robotics', label: 'Robotics', Icon: Bot },
            { id: 'pdf', label: 'PDFs', Icon: FileText },
            { id: 'library', label: 'Library', Icon: BookOpen },
            { id: 'engines', label: 'Engines', Icon: Cpu },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-blue-700 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Non-intrusive offline status notice */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-16 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg md:bottom-4"
        >
          <WifiOff className="h-3.5 w-3.5" />
          Offline — Saved notes remain available locally.
        </div>
      )}

      <InstallAppModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        canPromptNative={canPromptNative}
        isIOS={isIOS}
        onNativeInstall={triggerNativeInstall}
      />
    </div>
  );
}
