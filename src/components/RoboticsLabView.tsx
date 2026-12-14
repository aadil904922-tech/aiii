import React, { useState } from 'react';
import {
  Bot,
  Check,
  CheckCircle2,
  CircuitBoard,
  Code2,
  Copy,
  Download,
  HelpCircle,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  ROBOTICS_BLUEPRINT_PRESETS,
  ROBOTICS_PLATFORMS,
  ROBOTICS_QUIZ_TOPICS,
  STUDY_ENGINES,
  type QuizDifficulty,
  type RoboticsBlueprint,
  type RoboticsPlatform,
  type StudyEngineId,
  type StudyLanguage,
  type StudyQuiz,
} from '../lib/studyModels';
import { createRoboticsBlueprintPdf, triggerPdfDownload } from '../lib/pdfGenerator';
import { GRAPHIC_ASSETS, VisualBanner } from './StudyGraphics';

interface RoboticsLabViewProps {
  defaultEngineId: StudyEngineId;
  defaultLanguage: StudyLanguage;
  savedBlueprints: RoboticsBlueprint[];
  onSaveBlueprint: (blueprint: RoboticsBlueprint) => void;
}

export const RoboticsLabView: React.FC<RoboticsLabViewProps> = ({
  defaultEngineId,
  defaultLanguage,
  savedBlueprints,
  onSaveBlueprint,
}) => {
  const [labTab, setLabTab] = useState<'architect' | 'quiz'>('architect');

  // Circuit & Code Architect state
  const [projectIdea, setProjectIdea] = useState('');
  const [platform, setPlatform] = useState<RoboticsPlatform>('arduino-esp32');
  const [engineId, setEngineId] = useState<StudyEngineId>(defaultEngineId);
  const [language, setLanguage] = useState<StudyLanguage>(
    defaultLanguage === 'auto' ? 'english' : defaultLanguage
  );
  const [activeBlueprint, setActiveBlueprint] = useState<RoboticsBlueprint | null>(
    savedBlueprints[0] ?? null
  );
  const [isGeneratingBlueprint, setIsGeneratingBlueprint] = useState(false);
  const [blueprintError, setBlueprintError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // AI Robotics Quiz state
  const [quizTopic, setQuizTopic] = useState('');
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('intermediate');
  const [quizLanguage, setQuizLanguage] = useState<StudyLanguage>(
    defaultLanguage === 'auto' ? 'english' : defaultLanguage
  );
  const [quiz, setQuiz] = useState<StudyQuiz | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);

  const handleGenerateBlueprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectIdea.trim()) {
      setBlueprintError('Describe your robot project or click a preset below first.');
      return;
    }
    setIsGeneratingBlueprint(true);
    setBlueprintError(null);
    try {
      const res = await fetch('/api/study/robotics-blueprint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectIdea: projectIdea.trim(),
          platform,
          language,
          engineId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.blueprint) {
        throw new Error(data.error || 'Could not generate robotics blueprint.');
      }
      const bp = data.blueprint as RoboticsBlueprint;
      setActiveBlueprint(bp);
      onSaveBlueprint(bp);
    } catch (err) {
      setBlueprintError(
        err instanceof Error ? err.message : 'Failed to reach Lulla AI Robotics Architect.'
      );
    } finally {
      setIsGeneratingBlueprint(false);
    }
  };

  const handleCopyCode = async () => {
    if (!activeBlueprint?.code) return;
    try {
      await navigator.clipboard.writeText(activeBlueprint.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadBlueprintPdf = async () => {
    if (!activeBlueprint) return;
    setDownloadingPdf(true);
    try {
      const bytes = await createRoboticsBlueprintPdf(activeBlueprint);
      const slug = activeBlueprint.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 42);
      triggerPdfDownload(bytes, `lulla-robotics-${slug || 'blueprint'}.pdf`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleGenerateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizTopic.trim()) {
      setQuizError('Enter a robotics or engineering topic or choose one below.');
      return;
    }
    setIsGeneratingQuiz(true);
    setQuizError(null);
    setSelectedAnswers({});
    try {
      const res = await fetch('/api/study/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: quizTopic.trim(),
          difficulty,
          language: quizLanguage,
          engineId,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.quiz) {
        throw new Error(data.error || 'Could not generate quiz.');
      }
      setQuiz(data.quiz as StudyQuiz);
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Failed to generate AI quiz.');
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = quiz
    ? quiz.questions.reduce((acc, q, idx) => {
        return acc + (selectedAnswers[idx] === q.correctIndex ? 1 : 0);
      }, 0)
    : 0;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Editorial 2-column Robotics Lab Hero */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="lg:col-span-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              AI Robotics Lab · Circuits, Firmware &amp; Practice Quizzes
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
              Design Robots &amp; Test Your Mastery
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Generate complete Bill of Materials, pin-to-pin microcontroller wiring maps, ready-to-flash
              Arduino / ESP32 / ROS2 code, downloadable Build Guide PDFs, and interactive robotics MCQ quizzes.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Robotics Lab Mode"
            className="inline-flex self-start rounded-xl bg-slate-200/70 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={labTab === 'architect'}
              onClick={() => setLabTab('architect')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                labTab === 'architect'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <CircuitBoard className="h-3.5 w-3.5" />
              Circuit &amp; Code Architect
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={labTab === 'quiz'}
              onClick={() => setLabTab('quiz')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                labTab === 'quiz'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-blue-600 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              AI Robotics Quiz
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <VisualBanner
            src={GRAPHIC_ASSETS.roboticsLab}
            alt="Carbon-fiber autonomous rover chassis with ultrasonic sensor array and microcontroller on a dark blueprint mat"
            caption="Hardware wiring maps, firmware listings, and printable A4 build sheets"
            fallbackTitle="Lulla AI Robotics Lab"
            fallbackKind="robotics"
            className="aspect-[16/9] lg:aspect-auto lg:h-full lg:min-h-[200px]"
          />
        </div>
      </div>

      {labTab === 'architect' ? (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left Panel: Robot Spec Builder */}
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={handleGenerateBlueprint}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <div>
                <label
                  htmlFor="robot-idea-input"
                  className="block text-sm font-semibold text-slate-900 dark:text-slate-100"
                >
                  What robot do you want to build?
                </label>
                <textarea
                  id="robot-idea-input"
                  rows={3}
                  value={projectIdea}
                  onChange={(e) => setProjectIdea(e.target.value)}
                  placeholder="e.g., ESP32 obstacle avoiding rover with HC-SR04 sensor, L298N driver, and OLED distance display"
                  className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Quick Robotics Presets
                </p>
                <div className="flex flex-wrap gap-2">
                  {ROBOTICS_BLUEPRINT_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setProjectIdea(preset.idea);
                        setPlatform(preset.platform);
                        setBlueprintError(null);
                      }}
                      className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Controller Platform
                </span>
                <select
                  aria-label="Controller Platform"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as RoboticsPlatform)}
                  className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                >
                  {ROBOTICS_PLATFORMS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    AI Engine
                  </span>
                  <select
                    aria-label="Robotics AI Engine"
                    value={engineId}
                    onChange={(e) => setEngineId(e.target.value as StudyEngineId)}
                    className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    {STUDY_ENGINES.map((eng) => (
                      <option key={eng.id} value={eng.id}>
                        {eng.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Explanation Language
                  </span>
                  <select
                    aria-label="Blueprint Language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as StudyLanguage)}
                    className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    {LANGUAGE_OPTIONS.filter((l) => l.id !== 'auto').map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {blueprintError && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {blueprintError}
                </p>
              )}

              <button
                type="submit"
                disabled={isGeneratingBlueprint}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {isGeneratingBlueprint ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Architecting Circuit &amp; Firmware...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate Robot Blueprint
                  </>
                )}
              </button>
            </form>

            {savedBlueprints.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Recent Saved Blueprints ({savedBlueprints.length})
                </p>
                <div className="space-y-1.5">
                  {savedBlueprints.slice(0, 5).map((bp) => (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => setActiveBlueprint(bp)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                        activeBlueprint?.id === bp.id
                          ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 font-semibold'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{bp.title}</span>
                      <span className="shrink-0 font-mono text-[11px] uppercase opacity-75">
                        {bp.platform}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Panel: Generated Blueprint Spec Sheet */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            {!activeBlueprint ? (
              <div className="py-8 text-center space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                  <Bot className="h-6 w-6" />
                </div>
                <div className="mx-auto max-w-md">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    Bench-Ready Circuit &amp; Code Spec
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    Pick one of the presets or describe any robot idea on the left. Lulla AI will
                    design your BOM, GPIO wiring map, controller code, and a printable PDF build guide.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 pt-2 text-left sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                    <Wrench className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <p className="mt-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Bill of Materials
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Parts list with voltages, torque specs, and budget estimate.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                    <CircuitBoard className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    <p className="mt-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Pin-to-Pin Wiring
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Exact GPIO connections synced with your firmware pin constants.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                    <Code2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <p className="mt-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Firmware + PDF Guide
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Copyable C++/Python code and 1-click A4 Build Guide PDF export.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6" data-testid="robotics-blueprint-result">
                <div className="flex flex-col gap-3 border-b border-slate-200 dark:border-slate-800 pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {activeBlueprint.platform.toUpperCase()} · Est. {activeBlueprint.estimatedCost}
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                      {activeBlueprint.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {activeBlueprint.overview}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadBlueprintPdf}
                    disabled={downloadingPdf}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="h-4 w-4" />
                    {downloadingPdf ? 'Building PDF...' : 'Download Build PDF'}
                  </button>
                </div>

                {/* Bill of Materials */}
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
                    1. Bill of Materials ({activeBlueprint.components.length} Parts)
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-3 py-2.5 font-semibold">Component</th>
                          <th className="px-3 py-2.5 font-semibold">Qty</th>
                          <th className="px-3 py-2.5 font-semibold">Spec</th>
                          <th className="px-3 py-2.5 font-semibold">Role</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                        {activeBlueprint.components.map((item, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-slate-100">
                              {item.name}
                            </td>
                            <td className="px-3 py-2.5 font-mono tabular-nums">{item.qty}</td>
                            <td className="px-3 py-2.5 font-mono text-[11px]">{item.spec}</td>
                            <td className="px-3 py-2.5">{item.purpose}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Pin-to-Pin Wiring Table */}
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
                    2. Pin-to-Pin Wiring Map
                  </h3>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-3 py-2.5 font-semibold">Controller Pin</th>
                          <th className="px-3 py-2.5 font-semibold">Module Pin</th>
                          <th className="px-3 py-2.5 font-semibold">Signal</th>
                          <th className="px-3 py-2.5 font-semibold">Note</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                        {activeBlueprint.wiring.map((wire, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2.5 font-mono text-blue-700 dark:text-blue-400">
                              {wire.from}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-emerald-700 dark:text-emerald-400">
                              {wire.to}
                            </td>
                            <td className="px-3 py-2.5 font-semibold">{wire.signal}</td>
                            <td className="px-3 py-2.5 text-slate-500 dark:text-slate-400">
                              {wire.note}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Firmware Code Block */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      3. Ready-to-Flash Firmware ({activeBlueprint.codeLanguage || 'cpp'})
                    </h3>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                          Copied Code
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Code
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="max-h-[360px] overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
                    <code>{activeBlueprint.code}</code>
                  </pre>
                </div>

                {/* Calibration & Safety Tips */}
                {activeBlueprint.calibrationTips.length > 0 && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-400">
                      <ShieldAlert className="h-4 w-4" />
                      Calibration &amp; Electrical Safety Checklist
                    </div>
                    <ol className="mt-2.5 space-y-1.5 pl-5 list-decimal text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {activeBlueprint.calibrationTips.map((tip, idx) => (
                        <li key={idx}>{tip}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Interactive AI Robotics Quiz Tab */
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5">
            <form
              onSubmit={handleGenerateQuiz}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <label className="block">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Robotics or Engineering Topic
                </span>
                <input
                  type="text"
                  value={quizTopic}
                  onChange={(e) => setQuizTopic(e.target.value)}
                  placeholder="e.g., Inverse Kinematics, PID Tuning, Servo Torque"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </label>

              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Quick Robotics Quiz Topics
                </p>
                <div className="flex flex-wrap gap-2">
                  {ROBOTICS_QUIZ_TOPICS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setQuizTopic(t);
                        setQuizError(null);
                      }}
                      className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Difficulty
                  </span>
                  <select
                    aria-label="Quiz Difficulty"
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as QuizDifficulty)}
                    className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="exam-hard">Exam / GATE Hard</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Language
                  </span>
                  <select
                    aria-label="Quiz Language"
                    value={quizLanguage}
                    onChange={(e) => setQuizLanguage(e.target.value as StudyLanguage)}
                    className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    {LANGUAGE_OPTIONS.filter((l) => l.id !== 'auto').map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {quizError && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {quizError}
                </p>
              )}

              <button
                type="submit"
                disabled={isGeneratingQuiz}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {isGeneratingQuiz ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating 5 Robotics MCQs...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Start AI Practice Quiz
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            {!quiz ? (
              <div className="py-10 text-center space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                  <HelpCircle className="h-6 w-6" />
                </div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Instant Interactive Robotics Quiz
                </h2>
                <p className="mx-auto max-w-md text-sm text-slate-600 dark:text-slate-300">
                  Generate 5 tailored multiple-choice questions on kinematics, microcontrollers, PID
                  control, or ROS2 with instant grading and AI explanations.
                </p>
              </div>
            ) : (
              <div className="space-y-5" data-testid="robotics-quiz-result">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {quiz.difficulty.replace('-', ' ')} · {quiz.questions.length} Questions
                    </p>
                    <h2 className="mt-0.5 text-xl font-bold text-slate-900 dark:text-slate-100">
                      {quiz.topic}
                    </h2>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                      Score: {correctCount}/{quiz.questions.length}
                      {answeredCount > 0 ? ` (${answeredCount} answered)` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedAnswers({})}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  </div>
                </div>

                <div className="space-y-5">
                  {quiz.questions.map((q, qIdx) => {
                    const chosen = selectedAnswers[qIdx];
                    const isAnswered = chosen !== undefined;
                    const isCorrect = isAnswered && chosen === q.correctIndex;

                    return (
                      <div
                        key={qIdx}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            <span className="font-mono text-blue-600 dark:text-blue-400 mr-1.5">
                              Q{qIdx + 1}.
                            </span>
                            {q.question}
                          </h3>
                          {isAnswered && (
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                                isCorrect
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              }`}
                            >
                              {isCorrect ? (
                                <>
                                  <CheckCircle2 className="h-4 w-4" />
                                  Correct
                                </>
                              ) : (
                                <>
                                  <XCircle className="h-4 w-4" />
                                  Incorrect
                                </>
                              )}
                            </span>
                          )}
                        </div>

                        <div className="mt-3 grid grid-cols-1 gap-2">
                          {q.options.map((opt, oIdx) => {
                            const selectedThis = chosen === oIdx;
                            const isRightOpt = oIdx === q.correctIndex;
                            let btnStyle =
                              'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-blue-500';
                            if (isAnswered) {
                              if (isRightOpt) {
                                btnStyle =
                                  'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 font-semibold';
                              } else if (selectedThis && !isRightOpt) {
                                btnStyle =
                                  'border-red-500 bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-200';
                              } else {
                                btnStyle =
                                  'border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400';
                              }
                            }

                            return (
                              <button
                                key={oIdx}
                                type="button"
                                onClick={() =>
                                  setSelectedAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                                }
                                className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl border px-3.5 py-2 text-left text-xs transition-colors ${btnStyle}`}
                              >
                                <span className="font-mono font-semibold opacity-75">
                                  {String.fromCharCode(65 + oIdx)}.
                                </span>
                                <span className="flex-1">{opt}</span>
                              </button>
                            );
                          })}
                        </div>

                        {isAnswered && (
                          <p className="mt-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                            <strong className="text-slate-900 dark:text-slate-100">
                              Explanation:{' '}
                            </strong>
                            {q.explanation}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
