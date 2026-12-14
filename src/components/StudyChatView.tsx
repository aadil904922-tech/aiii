import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Bot,
  Check,
  Copy,
  FileDown,
  FileText,
  HelpCircle,
  ImagePlus,
  MessageSquarePlus,
  Moon,
  Paperclip,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  formatFileSize,
  getEngineProfile,
  LANGUAGE_OPTIONS,
  QUICK_STUDY_PROMPTS,
  STUDY_ENGINES,
  validateAttachmentFile,
  type AttachmentItem,
  type ChatSession,
  type StudyEngineId,
  type StudyLanguage,
} from '../lib/studyModels';
import { createChatExportPdf, triggerPdfDownload } from '../lib/pdfGenerator';
import { MarkdownRenderer } from './MarkdownRenderer';
import { GRAPHIC_ASSETS, SubjectDiagramSvg, VisualBanner } from './StudyGraphics';

interface StudyChatViewProps {
  sessions: ChatSession[];
  activeSessionId: string | null;
  engineId: StudyEngineId;
  language: StudyLanguage;
  theme: 'light' | 'dark';
  mobileDrawerOpen: boolean;
  onCloseMobileDrawer: () => void;
  onToggleTheme: () => void;
  onChangeEngine: (id: StudyEngineId) => void;
  onChangeLanguage: (lang: StudyLanguage) => void;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string) => void;
  onSendMessage: (text: string, attachments: AttachmentItem[]) => Promise<void>;
  onStopStreaming: () => void;
  isStreaming: boolean;
  onOpenPdfStudio: () => void;
  onOpenRoboticsLab: () => void;
}

function readFileAsBase64(file: File): Promise<{ base64: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      resolve({ base64, dataUrl });
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export const StudyChatView: React.FC<StudyChatViewProps> = ({
  sessions,
  activeSessionId,
  engineId,
  language,
  theme,
  mobileDrawerOpen,
  onCloseMobileDrawer,
  onToggleTheme,
  onChangeEngine,
  onChangeLanguage,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onSendMessage,
  onStopStreaming,
  isStreaming,
  onOpenPdfStudio,
  onOpenRoboticsLab,
}) => {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;
  const activeEngine = getEngineProfile(engineId);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleSpeak = (id: string, markdownText: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (speakingId === id) {
      synth.cancel();
      setSpeakingId(null);
      return;
    }
    synth.cancel();
    const plain = markdownText
      .replace(/```[\s\S]*?```/g, ' code snippet omitted. ')
      .replace(/[#*_`>$[\]()]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 1400);
    if (!plain) return;
    const utter = new SpeechSynthesisUtterance(plain);
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    synth.speak(utter);
  };

  const handleFilesAdded = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setValidationError(null);
    const added: AttachmentItem[] = [];
    for (const file of Array.from(fileList)) {
      const err = validateAttachmentFile({
        name: file.name,
        type: file.type,
        size: file.size,
      });
      if (err) {
        setValidationError(err);
        continue;
      }
      try {
        const { base64, dataUrl } = await readFileAsBase64(file);
        const mimeType =
          file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/png');
        added.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          mimeType,
          size: file.size,
          base64Data: base64,
          previewUrl: mimeType.startsWith('image/') ? dataUrl : undefined,
        });
      } catch {
        setValidationError(`Could not read "${file.name}". Please try again.`);
      }
    }
    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added]);
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isStreaming) return;
    const trimmed = input.trim();
    if (!trimmed && attachments.length === 0) {
      setValidationError('Type a question or attach an image or PDF to solve.');
      return;
    }
    setValidationError(null);
    const currentText = trimmed;
    const currentAttachments = [...attachments];
    setInput('');
    setAttachments([]);
    await onSendMessage(currentText, currentAttachments);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked in some contexts
    }
  };

  const handleExportChatPdf = async () => {
    if (!activeSession || activeSession.messages.length === 0) return;
    setExportingPdf(true);
    try {
      const bytes = await createChatExportPdf(activeSession.title, activeSession.messages);
      const slug = activeSession.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40);
      triggerPdfDownload(bytes, `lulla-ai-${slug || 'study-notes'}.pdf`);
    } finally {
      setExportingPdf(false);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="p-3 border-b border-slate-100 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            onNewSession();
            onCloseMobileDrawer();
          }}
          className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 transition-colors"
        >
          <MessageSquarePlus className="h-4 w-4" />
          New Study Chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        <p className="px-2.5 pt-2 pb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          Recent Sessions ({sessions.length})
        </p>
        {sessions.length === 0 ? (
          <p className="px-2.5 py-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Your solved questions and photo explanations will appear here automatically.
          </p>
        ) : (
          sessions.map((session) => {
            const isSelected = session.id === activeSessionId;
            return (
              <div
                key={session.id}
                className={`group flex items-center gap-1 rounded-xl transition-colors ${
                  isSelected
                    ? 'bg-blue-50 text-blue-900 dark:bg-blue-950/50 dark:text-blue-100'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectSession(session.id);
                    onCloseMobileDrawer();
                  }}
                  className="flex-1 min-h-[44px] min-w-0 px-3 py-2 text-left"
                >
                  <span className="block truncate text-sm font-medium">{session.title}</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {session.messages.length} msgs · {getEngineProfile(session.engineId).shortName}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSession(session.id)}
                  aria-label={`Delete session ${session.title}`}
                  className="mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 opacity-75 hover:bg-red-50 hover:text-red-600 hover:opacity-100 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-slate-100 dark:border-slate-800 p-3 space-y-2">
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full min-h-[40px] items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
        >
          <span>Appearance</span>
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            {theme === 'dark' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            {theme === 'dark' ? 'Dark' : 'Light'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex h-[calc(100dvh-52px-56px)] md:h-[calc(100dvh-60px)] w-full overflow-hidden">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-72 shrink-0 h-full">{sidebarContent}</aside>

      {/* Mobile slide-over history drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
            onClick={onCloseMobileDrawer}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[82vw] h-full shadow-2xl">
            <div className="absolute right-2 top-2 z-20">
              <button
                type="button"
                onClick={onCloseMobileDrawer}
                aria-label="Close study history"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/90 text-slate-600 dark:bg-slate-900/90 dark:text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main chat stage */}
      <section
        className="relative flex flex-1 flex-col min-w-0 bg-slate-50 dark:bg-slate-950"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFilesAdded(e.dataTransfer.files);
        }}
      >
        {isDragging && (
          <div className="pointer-events-none absolute inset-3 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-blue-500 bg-blue-50/90 dark:bg-blue-950/90">
            <p className="text-base font-semibold text-blue-700 dark:text-blue-200">
              Drop photos or PDF worksheets to solve with Lulla AI
            </p>
          </div>
        )}

        {/* Workspace sub-toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="hidden sm:inline">Engine</span>
              <select
                aria-label="Study Engine"
                value={engineId}
                onChange={(e) => onChangeEngine(e.target.value as StudyEngineId)}
                className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              >
                {STUDY_ENGINES.map((engine) => (
                  <option key={engine.id} value={engine.id}>
                    {engine.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="hidden sm:inline">Language</span>
              <select
                aria-label="Answer Language"
                value={language}
                onChange={(e) => onChangeLanguage(e.target.value as StudyLanguage)}
                className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:outline-none"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            {activeSession && activeSession.messages.length > 0 && (
              <button
                type="button"
                onClick={handleExportChatPdf}
                disabled={exportingPdf}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <FileDown className="h-3.5 w-3.5" />
                {exportingPdf ? 'Building PDF...' : 'Export PDF'}
              </button>
            )}
          </div>
        </div>

        {/* Message feed or Empty state */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 study-grid-bg">
          <div className="mx-auto w-full max-w-4xl">
            {!activeSession || activeSession.messages.length === 0 ? (
              <div className="py-2 sm:py-6 space-y-6">
                {/* Balanced 2-column editorial hero with bespoke artwork */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
                  <div className="lg:col-span-6 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                        {activeEngine.name} · Robotics, Circuits &amp; Unlimited Study AI
                      </p>
                      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
                        What are we building or solving today?
                      </h1>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        Ask any robotics, Arduino/ESP32, ROS2, physics, or math question in English,
                        Hinglish, or Hindi. Upload circuit photos or worksheets, generate robot
                        blueprints, or fill solutions into PDFs.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={onOpenRoboticsLab}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        <Bot className="h-4 w-4" />
                        Open Robotics Lab
                      </button>
                      <button
                        type="button"
                        onClick={onOpenPdfStudio}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        <FileText className="h-4 w-4" />
                        PDF Studio
                      </button>
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                      >
                        <ImagePlus className="h-4 w-4" />
                        Upload Photo
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <VisualBanner
                      src={GRAPHIC_ASSETS.heroDesk}
                      alt="Brushed aluminum 6-axis robotic arm on a dark obsidian engineering bench with kinematics calibration grid"
                      caption="Kinematics, ESP32/ROS2 code, circuit photos, and solved exam PDFs"
                      fallbackTitle="Lulla AI Robotics Bench"
                      fallbackKind="robotics"
                      className="aspect-[16/9] lg:aspect-auto lg:h-full lg:min-h-[210px]"
                    />
                  </div>
                </div>

                {/* Illustrated quick-start academic cards */}
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {QUICK_STUDY_PROMPTS.map((item) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => {
                        setInput(item.prompt);
                        textareaRef.current?.focus();
                      }}
                      className="group flex flex-col items-start rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-left hover:border-blue-500 dark:hover:border-blue-500 transition-colors"
                    >
                      <SubjectDiagramSvg subject={item.subject} />
                      <span className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                        {item.subject}
                      </span>
                      <span className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                        {item.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6 pb-4" data-testid="chat-messages">
                {activeSession.messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const timeStr = new Date(msg.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <article
                      key={msg.id}
                      className={
                        isUser
                          ? 'ml-auto max-w-[88%] rounded-2xl bg-slate-900 text-white dark:bg-blue-600 px-4 py-3.5'
                          : 'w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-4'
                      }
                    >
                      <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                        <span
                          className={
                            isUser
                              ? 'text-slate-300 dark:text-blue-100'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {isUser
                            ? `You · ${timeStr}`
                            : `${getEngineProfile(msg.engineId || engineId).name} · ${timeStr}`}
                        </span>
                        {!isUser && msg.content && (
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.content)}
                            aria-label="Copy solution"
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Copy
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mb-3 flex flex-wrap gap-2">
                          {msg.attachments.map((att) => (
                            <div
                              key={att.id}
                              className="flex items-center gap-2 rounded-xl bg-white/10 border border-white/15 px-2.5 py-1.5 text-xs"
                            >
                              {att.previewUrl ? (
                                <img
                                  src={att.previewUrl}
                                  alt={att.name}
                                  referrerPolicy="no-referrer"
                                  className="h-9 w-9 rounded-md object-cover"
                                />
                              ) : (
                                <FileText className="h-4 w-4 shrink-0" />
                              )}
                              <div className="min-w-0">
                                <p className="max-w-[160px] truncate font-medium">{att.name}</p>
                                <p className="text-[11px] opacity-80 tabular-nums">
                                  {formatFileSize(att.size)}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {isUser ? (
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.content}</p>
                      ) : msg.error ? (
                        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300">
                          {msg.content}
                        </div>
                      ) : msg.content ? (
                        <>
                          <MarkdownRenderer content={msg.content} />
                          {!isStreaming && (
                            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                              <button
                                type="button"
                                onClick={() =>
                                  void onSendMessage(
                                    'Explain the previous solution even more simply in friendly Hinglish with a short real-world robotics analogy.',
                                    []
                                  )
                                }
                                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                Explain Simpler (Hinglish)
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void onSendMessage(
                                    'Give me 1 similar robotics or STEM practice problem based on this topic (with a short hint, do not reveal the final number until I try).',
                                    []
                                  )
                                }
                                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                              >
                                <HelpCircle className="h-3.5 w-3.5" />
                                Practice Question
                              </button>
                              {typeof window !== 'undefined' && 'speechSynthesis' in window && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleSpeak(msg.id, msg.content)}
                                  className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                                >
                                  {speakingId === msg.id ? (
                                    <>
                                      <VolumeX className="h-3.5 w-3.5 text-red-500" />
                                      Stop Audio
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="h-3.5 w-3.5" />
                                      Listen
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          )}
                        </>
                      ) : (
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          Solving step-by-step...
                        </p>
                      )}
                    </article>
                  );
                })}
                <div ref={scrollEndRef} />
              </div>
            )}
          </div>
        </div>

        {/* Bottom multimodal composer */}
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
          <form onSubmit={handleSubmit} className="mx-auto w-full max-w-3xl">
            {validationError && (
              <p
                role="alert"
                className="mb-2 text-xs font-medium text-red-600 dark:text-red-400"
              >
                {validationError}
              </p>
            )}

            {attachments.length > 0 && (
              <div className="mb-2.5 flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                  >
                    {att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.name}
                        referrerPolicy="no-referrer"
                        className="h-8 w-8 rounded-md object-cover"
                      />
                    ) : (
                      <FileText className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="max-w-[140px] truncate font-medium text-slate-800 dark:text-slate-100">
                        {att.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatFileSize(att.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      aria-label={`Remove ${att.name}`}
                      className="ml-1 flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-end gap-2 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 focus-within:border-blue-600 dark:focus-within:border-blue-500 transition-colors">
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFilesAdded(e.target.files);
                  e.target.value = '';
                }}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFilesAdded(e.target.files);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                aria-label="Upload question photos"
                title="Upload photos (unlimited)"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
              >
                <ImagePlus className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach PDF or files"
                title="Attach PDF or images"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors"
              >
                <Paperclip className="h-5 w-5" />
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                aria-label="Ask Lulla AI any study question"
                placeholder="Ask any question or attach photo / PDF..."
                className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent py-2.5 text-sm leading-6 text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStopStreaming}
                  aria-label="Stop generating"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white hover:bg-red-700 transition-colors"
                >
                  <Square className="h-4 w-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  aria-label="Send question"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                >
                  <ArrowUp className="h-5 w-5" />
                </button>
              )}
            </div>
          </form>
        </div>
      </section>
    </div>
  );
};
