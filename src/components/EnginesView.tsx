import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { STUDY_ENGINES, type StudyEngineId } from '../lib/studyModels';
import { EngineEmblemSvg, GRAPHIC_ASSETS, VisualBanner } from './StudyGraphics';

interface EnginesViewProps {
  activeEngineId: StudyEngineId;
  onSelectEngine: (engineId: StudyEngineId, openChat?: boolean) => void;
}

export const EnginesView: React.FC<EnginesViewProps> = ({
  activeEngineId,
  onSelectEngine,
}) => {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Editorial 2-column hero with 5-beam optical prism artwork */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            5 Reasoning Profiles · Robotics &amp; STEM Ready
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Lulla AI Robotics &amp; Study Engines
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Switch between five specialized reasoning styles tuned for robotics kinematics,
            embedded C++/ROS2 coding, exam derivations, and rapid homework checks. Every mode
            accepts text, unlimited photos, and PDF worksheets.
          </p>
        </div>

        <div className="lg:col-span-6">
          <VisualBanner
            src={GRAPHIC_ASSETS.enginesPrism}
            alt="Optical glass prism splitting five cobalt and cerulean beams beside a machined aluminum robotic actuator on a dark drafting mat"
            caption="Five focused AI modes powered by one unified multimodal backend"
            fallbackTitle="Lulla AI Prism Engines"
            fallbackKind="engines"
            className="aspect-[16/9] lg:aspect-auto lg:h-full lg:min-h-[200px]"
          />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        {STUDY_ENGINES.map((engine, index) => {
          const isActive = engine.id === activeEngineId;
          return (
            <div
              key={engine.id}
              className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                isActive
                  ? 'border-blue-600 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-950/20'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">0{index + 1}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {engine.specialty} ·{' '}
                        {engine.thinkingLevel === 'NONE' ? 'Instant' : 'Adaptive Reasoning'}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {engine.name}
                    </h2>
                  </div>
                  <EngineEmblemSvg engineId={engine.id} />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {engine.tagline}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Vision · PDF · Math &amp; Code
                </span>
                <button
                  type="button"
                  onClick={() => onSelectEngine(engine.id, true)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200'
                  }`}
                >
                  {isActive ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Active — Open Chat
                    </>
                  ) : (
                    <>
                      Use Engine
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Open Architecture &amp; Local Privacy
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          All study personas run on Lulla AI&apos;s live server-side multimodal Gemini inference
          engine with custom academic system prompts and adaptive thinking depth. Your chat history
          and solved PDF library stay stored locally on your device, and you can export everything
          as JSON or clean A4 PDFs anytime.
        </p>
      </div>
    </div>
  );
};
