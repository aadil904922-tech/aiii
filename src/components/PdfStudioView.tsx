import React, { useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  Check,
  Download,
  Edit3,
  FileCheck2,
  FilePlus2,
  FileText,
  Loader2,
  Upload,
} from 'lucide-react';
import {
  formatFileSize,
  LANGUAGE_OPTIONS,
  STUDY_ENGINES,
  validateAttachmentFile,
  type PdfDetailLevel,
  type SolvedPdfDocument,
  type SolvedQuestion,
  type StudyEngineId,
  type StudyLanguage,
} from '../lib/studyModels';
import {
  createAnnotatedMergedPdf,
  createFreshSolutionPdf,
  generateSampleWorksheetPdf,
  triggerPdfDownload,
} from '../lib/pdfGenerator';
import { GRAPHIC_ASSETS, VisualBanner } from './StudyGraphics';

interface PdfStudioViewProps {
  defaultEngineId: StudyEngineId;
  defaultLanguage: StudyLanguage;
  activeDocument: SolvedPdfDocument | null;
  onDocumentCreated: (doc: SolvedPdfDocument) => void;
  onUpdateDocument: (doc: SolvedPdfDocument) => void;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export const PdfStudioView: React.FC<PdfStudioViewProps> = ({
  defaultEngineId,
  defaultLanguage,
  activeDocument,
  onDocumentCreated,
  onUpdateDocument,
}) => {
  const [studioTab, setStudioTab] = useState<'solve' | 'create'>('solve');

  // Upload & solve state
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadedBytes, setUploadedBytes] = useState<Uint8Array | null>(null);
  const [uploadedPageCount, setUploadedPageCount] = useState<number>(0);
  const [customInstructions, setCustomInstructions] = useState('');

  // Create new study PDF state
  const [topic, setTopic] = useState('');
  const [subject, setSubject] = useState('Robotics & Mechatronics');
  const [questionCount, setQuestionCount] = useState(6);

  // Shared generation options
  const [detailLevel, setDetailLevel] = useState<PdfDetailLevel>('step-by-step');
  const [language, setLanguage] = useState<StudyLanguage>(
    defaultLanguage === 'auto' ? 'english' : defaultLanguage
  );
  const [engineId, setEngineId] = useState<StudyEngineId>(defaultEngineId);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [downloadingType, setDownloadingType] = useState<'merged' | 'fresh' | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadPdfBytes = async (bytes: Uint8Array, name: string) => {
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      const parsed = await PDFDocument.load(bytes, { ignoreEncryption: true });
      setUploadedBytes(bytes);
      setUploadedFileName(name);
      setUploadedPageCount(parsed.getPageCount());
    } catch {
      setErrorMsg('Could not parse this PDF file. Please choose a standard PDF document.');
    }
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    const err = validateAttachmentFile({
      name: file.name,
      type: file.type || 'application/pdf',
      size: file.size,
    });
    if (err || (!file.type.includes('pdf') && !file.name.toLowerCase().endsWith('.pdf'))) {
      setErrorMsg(err || 'Please select a PDF (.pdf) file.');
      return;
    }
    const buffer = await file.arrayBuffer();
    await loadPdfBytes(new Uint8Array(buffer), file.name);
  };

  const handleLoadSampleWorksheet = async () => {
    setErrorMsg(null);
    const bytes = await generateSampleWorksheetPdf();
    await loadPdfBytes(bytes, 'robotics-mechatronics-worksheet.pdf');
    setStatusMessage('Loaded 4-question Robotics & Mechatronics sample worksheet PDF. Ready to solve!');
  };

  const handleSolvePdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadedBytes || !uploadedFileName) {
      setErrorMsg('Upload a PDF worksheet or click "Load Sample Worksheet" first.');
      return;
    }
    setIsLoading(true);
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      const pdfBase64 = uint8ToBase64(uploadedBytes);
      const res = await fetch('/api/study/solve-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pdfBase64,
          fileName: uploadedFileName,
          detailLevel,
          language,
          engineId,
          customInstructions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to solve PDF.');
      }
      const sol = data.solution;
      const doc: SolvedPdfDocument = {
        id: `pdf-${Date.now()}`,
        title: sol.title || `Solved: ${uploadedFileName}`,
        subject: sol.subject || 'Study Solutions',
        summary: sol.summary || '',
        sourceFileName: uploadedFileName,
        createdAt: Date.now(),
        language,
        engineId,
        mode: 'solved-upload',
        questions: Array.isArray(sol.questions) ? sol.questions : [],
      };
      onDocumentCreated(doc);
      setStatusMessage(
        `Solved ${doc.questions.length} questions! Download either the filled original PDF or a fresh solution book.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong while solving.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreatePdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setErrorMsg('Enter a topic or chapter name to build your new Study PDF.');
      return;
    }
    setIsLoading(true);
    setErrorMsg(null);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/study/create-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          subject,
          questionCount,
          detailLevel,
          language,
          engineId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate Study PDF.');
      }
      const sol = data.solution;
      const doc: SolvedPdfDocument = {
        id: `pdf-${Date.now()}`,
        title: sol.title || topic.trim(),
        subject: sol.subject || subject,
        summary: sol.summary || '',
        sourceFileName: `${topic.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`,
        createdAt: Date.now(),
        language,
        engineId,
        mode: 'generated-notes',
        questions: Array.isArray(sol.questions) ? sol.questions : [],
      };
      onDocumentCreated(doc);
      setStatusMessage(`Created new ${doc.questions.length}-question Study PDF ready to download.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create Study PDF.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadMerged = async () => {
    if (!activeDocument || !uploadedBytes) return;
    setDownloadingType('merged');
    try {
      const bytes = await createAnnotatedMergedPdf(uploadedBytes, activeDocument);
      const base = uploadedFileName?.replace(/\.pdf$/i, '') || 'worksheet';
      triggerPdfDownload(bytes, `${base}-solved-by-lulla-ai.pdf`);
    } catch {
      setErrorMsg('Could not merge into original PDF. Use "Download Fresh Solution PDF" instead.');
    } finally {
      setDownloadingType(null);
    }
  };

  const handleDownloadFresh = async () => {
    if (!activeDocument) return;
    setDownloadingType('fresh');
    try {
      const bytes = await createFreshSolutionPdf(activeDocument);
      const slug = activeDocument.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 44);
      triggerPdfDownload(bytes, `lulla-ai-${slug || 'solutions'}.pdf`);
    } finally {
      setDownloadingType(null);
    }
  };

  const updateQuestionField = (
    idx: number,
    patch: Partial<SolvedQuestion>
  ) => {
    if (!activeDocument) return;
    const nextQuestions = activeDocument.questions.map((q, i) =>
      i === idx ? { ...q, ...patch } : q
    );
    onUpdateDocument({ ...activeDocument, questions: nextQuestions });
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            PDF Solution Studio
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Upload a worksheet PDF to fill step-by-step solutions into it, or generate a brand-new
            solved Study PDF on any chapter.
          </p>
        </div>

        {/* Clean segmented mode selector */}
        <div
          role="tablist"
          aria-label="PDF Studio Mode"
          className="inline-flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'solve'}
            onClick={() => {
              setStudioTab('solve');
              setErrorMsg(null);
            }}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              studioTab === 'solve'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            Solve Uploaded PDF
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioTab === 'create'}
            onClick={() => {
              setStudioTab('create');
              setErrorMsg(null);
            }}
            className={`min-h-[38px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              studioTab === 'create'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
            }`}
          >
            Create New Study PDF
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left Zone: Configuration & Upload */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          {studioTab === 'solve' ? (
            <form onSubmit={handleSolvePdf} className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    1. Select Question Paper PDF
                  </label>
                  <button
                    type="button"
                    onClick={handleLoadSampleWorksheet}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 underline-offset-4 hover:underline"
                  >
                    Load Sample Worksheet
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    void handleFileChange(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />

                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    void handleFileChange(e.dataTransfer.files?.[0] ?? null);
                  }}
                  className="mt-2.5 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-5 text-center"
                >
                  {uploadedFileName && uploadedBytes ? (
                    <div className="space-y-2">
                      <FileCheck2 className="mx-auto h-7 w-7 text-emerald-600 dark:text-emerald-400" />
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 break-all">
                        {uploadedFileName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {uploadedPageCount} {uploadedPageCount === 1 ? 'page' : 'pages'} ·{' '}
                        {formatFileSize(uploadedBytes.byteLength)}
                      </p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-1 inline-flex min-h-[36px] items-center rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                      >
                        Change PDF
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Upload className="mx-auto h-6 w-6 text-slate-400" />
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        Drop your PDF worksheet here
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Exam papers, homework sheets, or textbook chapters up to 18 MB
                      </p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors"
                      >
                        Choose PDF File
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Study Engine
                  </span>
                  <select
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
                    Solution Language
                  </span>
                  <select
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

              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Solution Detail Style
                </span>
                <select
                  value={detailLevel}
                  onChange={(e) => setDetailLevel(e.target.value as PdfDetailLevel)}
                  className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                >
                  <option value="step-by-step">Step-by-Step Explanations</option>
                  <option value="concise-key">Concise Answer Key</option>
                  <option value="exam-mastery">Full Exam Derivations + Formulas</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Extra Instructions (optional)
                </span>
                <input
                  type="text"
                  value={customInstructions}
                  onChange={(e) => setCustomInstructions(e.target.value)}
                  placeholder="e.g., Solve only Section B, include SI units..."
                  className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </label>

              {errorMsg && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Reading PDF &amp; Solving Questions...
                  </>
                ) : (
                  <>
                    <FileCheck2 className="h-4 w-4" />
                    Solve PDF &amp; Fill Answers
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleCreatePdf} className="space-y-4">
              <label className="block">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Topic or Chapter Name
                </span>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., 2-DOF Arm Kinematics & PID Control Numericals"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Subject
                  </span>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                  >
                    <option value="Robotics & Mechatronics">Robotics &amp; Mechatronics</option>
                    <option value="Embedded Systems & IoT">Embedded Systems &amp; IoT</option>
                    <option value="Physics & Mathematics">Physics &amp; Mathematics</option>
                    <option value="Mathematics">Mathematics</option>
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Biology">Biology</option>
                    <option value="Computer Science">Computer Science</option>
                    <option value="Competitive Exams">Competitive Exams</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Questions: <strong className="font-mono tabular-nums">{questionCount}</strong>
                  </span>
                  <input
                    type="range"
                    min={3}
                    max={12}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="mt-3 w-full accent-blue-600"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Study Engine
                  </span>
                  <select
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
                    Language
                  </span>
                  <select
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

              <label className="block">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Solution Depth
                </span>
                <select
                  value={detailLevel}
                  onChange={(e) => setDetailLevel(e.target.value as PdfDetailLevel)}
                  className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100"
                >
                  <option value="step-by-step">Step-by-Step Explanations</option>
                  <option value="concise-key">Concise Revision Key</option>
                  <option value="exam-mastery">Full Exam Derivations + Formulas</option>
                </select>
              </label>

              {errorMsg && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating Solved Study PDF...
                  </>
                ) : (
                  <>
                    <FilePlus2 className="h-4 w-4" />
                    Generate New Study PDF
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Right Zone: Solved Preview & Dual PDF Download */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          {!activeDocument ? (
            <div className="space-y-5">
              <VisualBanner
                src={GRAPHIC_ASSETS.pdfStudio}
                alt="Overhead view of solved academic worksheets and a bound physics and calculus solution workbook"
                caption="Original worksheet preserved + clean A4 solution pages generated automatically"
                fallbackTitle="PDF Solution Studio Preview"
                fallbackKind="pdf"
                className="aspect-[16/9] w-full"
              />
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Two Ready-to-Print PDFs From One Upload
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Upload any question sheet or load the sample worksheet. Lulla AI extracts every
                  question, verifies formulas, lets you edit answers inline, and builds two PDFs:
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 text-left sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    1. Solved Copy of Your PDF
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Keeps your original PDF pages intact and appends formatted solutions directly into it.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    2. Fresh Solution Book PDF
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Generates a brand-new A4 study sheet with numbered derivations, formulas, and final answers.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div data-testid="solved-pdf-preview">
              {statusMessage && (
                <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
                  {statusMessage}
                </div>
              )}

              <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeDocument.subject} · {activeDocument.questions.length} Solved Questions ·{' '}
                  {activeDocument.sourceFileName}
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                  {activeDocument.title}
                </h2>
                {activeDocument.summary && (
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {activeDocument.summary}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-2.5">
                  {uploadedBytes && activeDocument.mode === 'solved-upload' && (
                    <button
                      type="button"
                      onClick={handleDownloadMerged}
                      disabled={downloadingType !== null}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Download className="h-4 w-4" />
                      {downloadingType === 'merged'
                        ? 'Building PDF...'
                        : 'Download Solved Copy (Original + Answers)'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleDownloadFresh}
                    disabled={downloadingType !== null}
                    className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      uploadedBytes && activeDocument.mode === 'solved-upload'
                        ? 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    <Download className="h-4 w-4" />
                    {downloadingType === 'fresh'
                      ? 'Building PDF...'
                      : 'Download Fresh Solution PDF'}
                  </button>
                </div>
              </div>

              <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                {activeDocument.questions.map((q, idx) => {
                  const isEditing = editingIndex === idx;
                  return (
                    <div key={`${q.number}-${idx}`} className="py-4 first:pt-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {q.number || `Q${idx + 1}`} · {q.topic}
                          </p>
                          <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {q.questionText}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingIndex(isEditing ? null : idx)}
                          aria-label={isEditing ? `Done editing ${q.number}` : `Edit ${q.number}`}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 shrink-0"
                        >
                          {isEditing ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Done
                            </>
                          ) : (
                            <>
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </>
                          )}
                        </button>
                      </div>

                      {q.keyFormula && q.keyFormula.trim() && (
                        <p className="mt-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-3 py-1.5 font-mono text-xs text-blue-700 dark:text-blue-300">
                          Formula: {q.keyFormula}
                        </p>
                      )}

                      {isEditing ? (
                        <div className="mt-3 space-y-2.5">
                          <label className="block">
                            <span className="text-xs font-medium text-slate-500">
                              Steps (one per line)
                            </span>
                            <textarea
                              rows={4}
                              value={q.steps.join('\n')}
                              onChange={(e) =>
                                updateQuestionField(idx, {
                                  steps: e.target.value
                                    .split('\n')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                })
                              }
                              className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs text-slate-900 dark:text-slate-100"
                            />
                          </label>
                          <label className="block">
                            <span className="text-xs font-medium text-slate-500">
                              Final Answer
                            </span>
                            <input
                              type="text"
                              value={q.finalAnswer}
                              onChange={(e) =>
                                updateQuestionField(idx, { finalAnswer: e.target.value })
                              }
                              className="mt-1 w-full min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100"
                            />
                          </label>
                        </div>
                      ) : (
                        <>
                          <ol className="mt-2.5 space-y-1.5 pl-5 list-decimal text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                            {q.steps.map((step, sIdx) => (
                              <li key={sIdx}>{step}</li>
                            ))}
                          </ol>
                          <p className="mt-3 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                            Final Answer: {q.finalAnswer}
                          </p>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
