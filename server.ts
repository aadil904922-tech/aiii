import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type, type Content, type Part } from '@google/genai';
import {
  buildFullSystemInstruction,
  getEngineProfile,
  getLanguageInstruction,
  type PdfDetailLevel,
  type QuizDifficulty,
  type RoboticsPlatform,
  type StudyEngineId,
  type StudyLanguage,
} from './src/lib/studyModels';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const PRIMARY_TIMEOUT_MS = 9000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check your API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function mapThinkingConfig(
  model: string,
  level: 'LOW' | 'MEDIUM' | 'HIGH' | 'NONE'
) {
  if (model === FALLBACK_MODEL || level === 'NONE') return undefined;
  const map: Record<'LOW' | 'MEDIUM' | 'HIGH', ThinkingLevel> = {
    LOW: ThinkingLevel.LOW,
    MEDIUM: ThinkingLevel.MEDIUM,
    HIGH: ThinkingLevel.HIGH,
  };
  return { thinkingLevel: map[level] };
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  let raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      raw = String(parsed.error.message);
    }
  } catch {
    // Keep raw message
  }
  const lower = raw.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API key is missing or unauthorized. Please check your API key in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit reached momentarily. Please wait a few seconds and try again.',
    };
  }
  if (lower.includes('high demand') || lower.includes('unavailable') || lower.includes('503')) {
    return {
      status: 503,
      message: 'The AI server is temporarily busy. Please try again in a few seconds.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: 'Requested AI model is currently unavailable. Try switching study engine mode.',
    };
  }
  return {
    status: 500,
    message: raw || 'An unexpected error occurred while contacting Lulla AI.',
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function isRetryableError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('timed out') ||
    msg.includes('429')
  );
}

/**
 * Generates structured or non-streaming Gemini content with automatic retry
 * and seamless failover to gemini-3.5-flash-lite if the primary model is congested.
 */
async function generateWithResilience(
  ai: GoogleGenAI,
  primaryModel: string,
  thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'NONE',
  params: {
    contents: Content[] | { parts: Part[] } | string;
    systemInstruction: string;
    responseMimeType?: string;
    responseSchema?: Record<string, unknown>;
  }
) {
  const attemptOrder =
    primaryModel === FALLBACK_MODEL
      ? [FALLBACK_MODEL, FALLBACK_MODEL]
      : [primaryModel, FALLBACK_MODEL, FALLBACK_MODEL];

  let lastErr: unknown;
  for (let i = 0; i < attemptOrder.length; i++) {
    const model = attemptOrder[i];
    const thinkingConfig = mapThinkingConfig(model, thinkingLevel);
    const timeoutMs = model === FALLBACK_MODEL ? 25000 : PRIMARY_TIMEOUT_MS;
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
            ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
            ...(params.responseSchema ? { responseSchema: params.responseSchema } : {}),
            ...(thinkingConfig ? { thinkingConfig } : {}),
          },
        }),
        timeoutMs,
        model
      );
      return response;
    } catch (err) {
      lastErr = err;
      if (!isRetryableError(err) || i === attemptOrder.length - 1) {
        throw err;
      }
      await sleep(500 * (i + 1));
    }
  }
  throw lastErr;
}

const SOLVED_PDF_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Clean academic title for the solved document or study sheet.',
    },
    subject: {
      type: Type.STRING,
      description: 'Primary academic subject (e.g., Physics, Mathematics, Biology, Computer Science).',
    },
    summary: {
      type: Type.STRING,
      description: 'Brief 2-3 sentence study overview and key exam takeaway.',
    },
    questions: {
      type: Type.ARRAY,
      description: 'Ordered list of every question found or generated, with step-by-step solutions.',
      items: {
        type: Type.OBJECT,
        properties: {
          number: {
            type: Type.STRING,
            description: 'Question label such as Q1, Q2, 1(a).',
          },
          questionText: {
            type: Type.STRING,
            description: 'Exact question text extracted from the PDF or generated for the topic.',
          },
          topic: {
            type: Type.STRING,
            description: 'Short chapter or concept name.',
          },
          keyFormula: {
            type: Type.STRING,
            description: 'Core formula, theorem, or rule used (empty string if not applicable).',
          },
          steps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Clear, ordered solution steps showing calculations and reasoning.',
          },
          finalAnswer: {
            type: Type.STRING,
            description: 'Crisp, unambiguous final answer with units.',
          },
        },
        required: ['number', 'questionText', 'topic', 'steps', 'finalAnswer'],
      },
    },
  },
  required: ['title', 'subject', 'summary', 'questions'],
};

const ROBOTICS_BLUEPRINT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: 'Concise engineering title for the robot build.',
    },
    overview: {
      type: Type.STRING,
      description: '2-3 sentence architectural overview explaining how sensors, controller, and actuators work together.',
    },
    estimatedCost: {
      type: Type.STRING,
      description: 'Approximate DIY parts budget (e.g. "$25 - $40 / ₹2,000 - ₹3,200").',
    },
    codeLanguage: {
      type: Type.STRING,
      description: 'Programming language identifier such as cpp, python, or c.',
    },
    components: {
      type: Type.ARRAY,
      description: 'Bill of materials with 5-8 concrete robotics components.',
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: 'Component model name (e.g. ESP32 DevKit v1, HC-SR04).' },
          qty: { type: Type.STRING, description: 'Quantity such as 1, 2, 4.' },
          spec: { type: Type.STRING, description: 'Voltage, torque, or interface specification.' },
          purpose: { type: Type.STRING, description: 'Role in the robot architecture.' },
        },
        required: ['name', 'qty', 'spec', 'purpose'],
      },
    },
    wiring: {
      type: Type.ARRAY,
      description: 'Pin-to-pin wiring table with 6-10 clear hardware connections.',
      items: {
        type: Type.OBJECT,
        properties: {
          from: { type: Type.STRING, description: 'Source board pin (e.g. ESP32 GPIO 5).' },
          to: { type: Type.STRING, description: 'Target module pin (e.g. HC-SR04 TRIG).' },
          signal: { type: Type.STRING, description: 'Signal type (PWM, I2C, Digital Out, 5V Power, GND).' },
          note: { type: Type.STRING, description: 'Short wiring/safety note (e.g. Common GND required).' },
        },
        required: ['from', 'to', 'signal', 'note'],
      },
    },
    code: {
      type: Type.STRING,
      description: 'Complete, well-commented, ready-to-flash firmware or node code matching the wiring pins.',
    },
    calibrationTips: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '3-5 practical bench testing, PID tuning, or electrical safety tips.',
    },
  },
  required: ['title', 'overview', 'estimatedCost', 'codeLanguage', 'components', 'wiring', 'code', 'calibrationTips'],
};

const STUDY_QUIZ_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    topic: {
      type: Type.STRING,
      description: 'Clean title of the robotics or STEM quiz topic.',
    },
    questions: {
      type: Type.ARRAY,
      description: 'Exactly 5 multiple-choice questions.',
      items: {
        type: Type.OBJECT,
        properties: {
          question: {
            type: Type.STRING,
            description: 'Clear question stem with any numerical values and units.',
          },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exactly 4 distinct answer options.',
          },
          correctIndex: {
            type: Type.INTEGER,
            description: 'Zero-based index (0, 1, 2, or 3) of the single correct option.',
          },
          explanation: {
            type: Type.STRING,
            description: 'Concise 2-3 sentence step-by-step explanation verifying the right answer.',
          },
        },
        required: ['question', 'options', 'correctIndex', 'explanation'],
      },
    },
  },
  required: ['topic', 'questions'],
};

function detailInstruction(level: PdfDetailLevel): string {
  switch (level) {
    case 'concise-key':
      return 'Keep steps compact and crisp (2-3 key steps per question) like an official exam answer key.';
    case 'exam-mastery':
      return 'Provide thorough, top-scorer exam derivations with clear reasoning, intermediate checks, and key formulas for every question.';
    case 'step-by-step':
    default:
      return 'Provide clear, well-paced step-by-step solutions that any student can follow line by line.';
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '35mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'lulla-ai' });
  });

  // Streaming multimodal chat endpoint (text + unlimited images + PDFs)
  app.post('/api/study/chat', async (req, res) => {
    const {
      engineId = 'lulla-gemini',
      language = 'auto',
      history = [],
      message = '',
      attachments = [],
    } = req.body as {
      engineId?: StudyEngineId;
      language?: StudyLanguage;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
      message?: string;
      attachments?: Array<{ name: string; mimeType: string; base64Data: string }>;
    };

    const trimmedMsg = typeof message === 'string' ? message.trim() : '';
    const validAttachments = Array.isArray(attachments) ? attachments : [];
    if (!trimmedMsg && validAttachments.length === 0) {
      res.status(400).json({ error: 'Please enter a question or attach an image or PDF.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const ai = getGeminiClient();
      const engine = getEngineProfile(engineId);
      const systemInstruction = buildFullSystemInstruction(engineId, language);

      const contents: Content[] = [];
      const recentHistory = Array.isArray(history) ? history.slice(-12) : [];
      for (const turn of recentHistory) {
        if (!turn?.content?.trim()) continue;
        contents.push({
          role: turn.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: turn.content }],
        });
      }

      const currentParts: Part[] = [];
      for (const att of validAttachments) {
        if (att?.base64Data && att?.mimeType) {
          currentParts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.base64Data,
            },
          });
        }
      }

      currentParts.push({
        text:
          trimmedMsg ||
          'Please carefully analyze the attached study material (image/PDF), transcribe each question clearly, and solve everything step-by-step.',
      });

      contents.push({
        role: 'user',
        parts: currentParts,
      });

      const attemptModels =
        engine.backendModel === FALLBACK_MODEL
          ? [FALLBACK_MODEL, FALLBACK_MODEL]
          : [engine.backendModel, FALLBACK_MODEL];

      let streamedAny = false;
      let lastError: unknown = null;

      for (let i = 0; i < attemptModels.length; i++) {
        const model = attemptModels[i];
        const thinkingConfig = mapThinkingConfig(model, engine.thinkingLevel);
        try {
          const stream = await withTimeout(
            ai.models.generateContentStream({
              model,
              contents,
              config: {
                systemInstruction,
                ...(thinkingConfig ? { thinkingConfig } : {}),
              },
            }),
            model === FALLBACK_MODEL ? 20000 : PRIMARY_TIMEOUT_MS,
            model
          );

          const iterator = stream[Symbol.asyncIterator]();
          const first = await withTimeout(
            iterator.next(),
            model === FALLBACK_MODEL ? 20000 : PRIMARY_TIMEOUT_MS,
            `${model} first token`
          );

          if (!first.done && first.value?.text) {
            streamedAny = true;
            sendEvent({ text: first.value.text });
          }

          while (true) {
            const next = await iterator.next();
            if (next.done) break;
            const text = next.value?.text;
            if (text) {
              streamedAny = true;
              sendEvent({ text });
            }
          }

          if (streamedAny) {
            lastError = null;
            break;
          }
        } catch (err) {
          lastError = err;
          if (streamedAny || !isRetryableError(err) || i === attemptModels.length - 1) {
            throw err;
          }
          await sleep(400);
        }
      }

      if (lastError && !streamedAny) {
        throw lastError;
      }

      sendEvent({ done: true });
      res.end();
    } catch (err) {
      const formatted = formatGeminiError(err);
      sendEvent({ error: formatted.message, status: formatted.status });
      res.end();
    }
  });

  // PDF Solver endpoint: reads uploaded PDF and returns structured JSON solutions
  app.post('/api/study/solve-pdf', async (req, res) => {
    const {
      pdfBase64,
      fileName = 'worksheet.pdf',
      detailLevel = 'step-by-step',
      language = 'english',
      engineId = 'lulla-gemini',
      customInstructions = '',
    } = req.body as {
      pdfBase64?: string;
      fileName?: string;
      detailLevel?: PdfDetailLevel;
      language?: StudyLanguage;
      engineId?: StudyEngineId;
      customInstructions?: string;
    };

    if (!pdfBase64 || typeof pdfBase64 !== 'string') {
      res.status(400).json({ error: 'Please upload a valid PDF file first.' });
      return;
    }

    try {
      const ai = getGeminiClient();
      const engine = getEngineProfile(engineId);
      const langInstr = getLanguageInstruction(language);
      const detailInstr = detailInstruction(detailLevel);

      const prompt = [
        `Analyze the attached PDF ("${fileName}") thoroughly.`,
        'Identify every question, problem, exercise, or blank in the PDF and solve ALL of them accurately.',
        'If the PDF contains study notes or textbook pages instead of explicit questions, extract the key concepts and create 5-8 exam-oriented Q&A solutions covering the material.',
        detailInstr,
        `Language preference: ${langInstr}`,
        'Important formatting note: Write mathematical expressions cleanly in readable plain-text notation (e.g., x^2, sqrt(x), 1/2, m/s^2) so they render crisply both on screen and in generated PDF documents.',
        customInstructions?.trim() ? `Additional student instructions: ${customInstructions.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await generateWithResilience(
        ai,
        engine.backendModel,
        engine.thinkingLevel,
        {
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: 'application/pdf',
                  data: pdfBase64,
                },
              },
              { text: prompt },
            ],
          },
          systemInstruction:
            'You are Lulla AI PDF Solver, an expert academic tutor who reads question papers and worksheets with high precision and produces complete, verified, student-friendly solution sheets.',
          responseMimeType: 'application/json',
          responseSchema: SOLVED_PDF_SCHEMA,
        }
      );

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText);
      res.json({ solution: parsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Create Brand-New Study PDF endpoint: generates structured notes + solved practice questions
  app.post('/api/study/create-pdf', async (req, res) => {
    const {
      topic = '',
      subject = 'General Studies',
      questionCount = 6,
      detailLevel = 'step-by-step',
      language = 'english',
      engineId = 'lulla-gemini',
    } = req.body as {
      topic?: string;
      subject?: string;
      questionCount?: number;
      detailLevel?: PdfDetailLevel;
      language?: StudyLanguage;
      engineId?: StudyEngineId;
    };

    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      res.status(400).json({ error: 'Please enter a study topic or chapter name.' });
      return;
    }

    const safeCount = Math.min(12, Math.max(3, Number(questionCount) || 6));

    try {
      const ai = getGeminiClient();
      const engine = getEngineProfile(engineId);
      const langInstr = getLanguageInstruction(language);
      const detailInstr = detailInstruction(detailLevel);

      const prompt = [
        `Create a comprehensive, exam-ready Study Solution PDF on the topic: "${cleanTopic}" (Subject: ${subject}).`,
        `Generate ${safeCount} high-value, progressive study questions (from core concepts to challenging exam problems) with complete solutions.`,
        detailInstr,
        `Language preference: ${langInstr}`,
        'Use crisp, readable plain-text math expressions (e.g., F = m * a, x^2, sqrt(2)) so the generated PDF reads cleanly.',
      ].join('\n\n');

      const response = await generateWithResilience(
        ai,
        engine.backendModel,
        engine.thinkingLevel,
        {
          contents: prompt,
          systemInstruction:
            'You are Lulla AI Study PDF Creator. Generate accurate, structured academic notes and solved exam practice questions tailored to students.',
          responseMimeType: 'application/json',
          responseSchema: SOLVED_PDF_SCHEMA,
        }
      );

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText);
      res.json({ solution: parsed });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Robotics AI Lab: Circuit, BOM, Pinout & Firmware Blueprint Generator
  app.post('/api/study/robotics-blueprint', async (req, res) => {
    const {
      projectIdea = '',
      platform = 'arduino-esp32',
      language = 'english',
      engineId = 'lulla-gemini',
    } = req.body as {
      projectIdea?: string;
      platform?: RoboticsPlatform;
      language?: StudyLanguage;
      engineId?: StudyEngineId;
    };

    const cleanIdea = projectIdea.trim();
    if (!cleanIdea) {
      res.status(400).json({ error: 'Please describe the robot or mechatronics project you want to build.' });
      return;
    }

    try {
      const ai = getGeminiClient();
      const engine = getEngineProfile(engineId);
      const langInstr = getLanguageInstruction(language);

      const prompt = [
        `Design a complete, practical DIY Robotics Engineering Blueprint for: "${cleanIdea}".`,
        `Target controller platform: ${platform}.`,
        'Include: (1) a concrete Bill of Materials (5-8 real components with voltages/specs), (2) a pin-to-pin wiring table that matches the exact GPIO/pin numbers used in your code, (3) clean, compilable/runnable starter code with comments, and (4) 3-5 calibration & electrical safety tips (e.g. common ground, external motor power, logic level safety).',
        `Language preference for descriptions and tips: ${langInstr}. Keep code comments concise and valid for the language.`,
      ].join('\n\n');

      const response = await generateWithResilience(
        ai,
        engine.backendModel,
        engine.thinkingLevel,
        {
          contents: prompt,
          systemInstruction:
            'You are Lulla AI Robotics Architect, a senior mechatronics and embedded systems engineer. Produce accurate, safe, bench-ready robot blueprints with matching pin definitions and code.',
          responseMimeType: 'application/json',
          responseSchema: ROBOTICS_BLUEPRINT_SCHEMA,
        }
      );

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText);
      res.json({
        blueprint: {
          ...parsed,
          id: `rb-${Date.now()}`,
          platform,
          createdAt: Date.now(),
        },
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // AI Robotics & STEM Interactive Quiz Generator
  app.post('/api/study/quiz', async (req, res) => {
    const {
      topic = '',
      difficulty = 'intermediate',
      language = 'english',
      engineId = 'lulla-gemini',
    } = req.body as {
      topic?: string;
      difficulty?: QuizDifficulty;
      language?: StudyLanguage;
      engineId?: StudyEngineId;
    };

    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      res.status(400).json({ error: 'Please enter a robotics or engineering topic for the quiz.' });
      return;
    }

    try {
      const ai = getGeminiClient();
      const engine = getEngineProfile(engineId);
      const langInstr = getLanguageInstruction(language);

      const prompt = [
        `Generate a 5-question multiple-choice quiz on: "${cleanTopic}".`,
        `Difficulty level: ${difficulty}.`,
        'Each question must have exactly 4 distinct options, a valid correctIndex (0 to 3), and a clear step-by-step explanation.',
        `Language preference: ${langInstr}`,
      ].join('\n\n');

      const response = await generateWithResilience(
        ai,
        engine.backendModel,
        engine.thinkingLevel,
        {
          contents: prompt,
          systemInstruction:
            'You are Lulla AI Robotics Quiz Master. Create accurate, conceptual and numerical MCQs for robotics, electronics, control theory, and STEM students.',
          responseMimeType: 'application/json',
          responseSchema: STUDY_QUIZ_SCHEMA,
        }
      );

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText);
      res.json({
        quiz: {
          topic: parsed.topic || cleanTopic,
          difficulty,
          questions: Array.isArray(parsed.questions) ? parsed.questions : [],
        },
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lulla AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Lulla AI server:', err);
  process.exit(1);
});
