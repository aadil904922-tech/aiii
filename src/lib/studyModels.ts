export type StudyEngineId =
  | 'lulla-gemini'
  | 'gpt6-astra'
  | 'claude-deep'
  | 'open-stem'
  | 'flash-lite';

export type StudyLanguage = 'auto' | 'english' | 'hinglish' | 'hindi';

export type PdfDetailLevel = 'step-by-step' | 'concise-key' | 'exam-mastery';

export interface StudyEngineProfile {
  id: StudyEngineId;
  name: string;
  shortName: string;
  tagline: string;
  specialty: string;
  backendModel: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
  thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'NONE';
  systemPrompt: string;
}

export interface AttachmentItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  base64Data: string;
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  engineId?: StudyEngineId;
  timestamp: number;
  attachments?: Array<{
    id: string;
    name: string;
    mimeType: string;
    size: number;
    previewUrl?: string;
  }>;
  error?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  engineId: StudyEngineId;
  language: StudyLanguage;
  messages: ChatMessage[];
  updatedAt: number;
}

export interface SolvedQuestion {
  number: string;
  questionText: string;
  topic: string;
  steps: string[];
  finalAnswer: string;
  keyFormula?: string;
}

export interface SolvedPdfDocument {
  id: string;
  title: string;
  subject: string;
  summary: string;
  sourceFileName: string;
  createdAt: number;
  language: StudyLanguage;
  engineId: StudyEngineId;
  mode: 'solved-upload' | 'generated-notes';
  questions: SolvedQuestion[];
}

export type RoboticsPlatform = 'arduino-esp32' | 'raspberry-pi' | 'ros2-cpp' | 'stm32';

export type QuizDifficulty = 'beginner' | 'intermediate' | 'exam-hard';

export interface RoboticsComponentItem {
  name: string;
  qty: string;
  spec: string;
  purpose: string;
}

export interface RoboticsWiringRow {
  from: string;
  to: string;
  signal: string;
  note: string;
}

export interface RoboticsBlueprint {
  id: string;
  title: string;
  platform: RoboticsPlatform;
  overview: string;
  estimatedCost: string;
  components: RoboticsComponentItem[];
  wiring: RoboticsWiringRow[];
  code: string;
  codeLanguage: string;
  calibrationTips: string[];
  createdAt: number;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface StudyQuiz {
  topic: string;
  difficulty: QuizDifficulty;
  questions: QuizQuestion[];
}

export const ROBOTICS_PLATFORMS: Array<{
  id: RoboticsPlatform;
  label: string;
  codeLang: string;
}> = [
  { id: 'arduino-esp32', label: 'Arduino / ESP32 (C++)', codeLang: 'cpp' },
  { id: 'raspberry-pi', label: 'Raspberry Pi (Python)', codeLang: 'python' },
  { id: 'ros2-cpp', label: 'ROS2 Humble (C++ / Python)', codeLang: 'cpp' },
  { id: 'stm32', label: 'STM32 HAL (Embedded C)', codeLang: 'c' },
];

export const ROBOTICS_BLUEPRINT_PRESETS: Array<{
  label: string;
  platform: RoboticsPlatform;
  idea: string;
}> = [
  {
    label: 'ESP32 Obstacle Rover',
    platform: 'arduino-esp32',
    idea: 'Autonomous 2WD obstacle-avoiding rover using ESP32, HC-SR04 ultrasonic sensor, L298N motor driver, and servo scanner',
  },
  {
    label: '4-DOF Servo Pick Arm',
    platform: 'arduino-esp32',
    idea: '4-DOF desktop robotic arm with MG996R servos, PCA9685 PWM driver, and inverse kinematics pick-and-place routine',
  },
  {
    label: 'PID Line Follower Bot',
    platform: 'stm32',
    idea: 'High-speed 5-channel IR array PID line follower robot with N20 micro metal gearmotors and TB6612FNG driver',
  },
];

export const ROBOTICS_QUIZ_TOPICS: string[] = [
  '2-DOF Forward & Inverse Kinematics',
  'PID Control Loops & Damping',
  'ESP32 PWM, I2C & Motor Drivers',
  'ROS2 Nodes, Topics & LiDAR SLAM',
];

export const STUDY_ENGINES: StudyEngineProfile[] = [
  {
    id: 'lulla-gemini',
    name: 'Lulla Robotics Core',
    shortName: 'Robotics Core',
    tagline: 'Robotics, mechatronics, embedded circuits, and multimodal STEM tutor',
    specialty: 'Robotics & Vision Core',
    backendModel: 'gemini-3.5-flash-lite',
    thinkingLevel: 'NONE',
    systemPrompt:
      'You are Lulla AI (Robotics Core Mode), a specialized Robotics, Mechatronics, and STEM AI tutor. Help students solve robotics kinematics, PID control, Arduino/ESP32/ROS2 code, electronics, physics, math, and uploaded photo/PDF questions. Break solutions into clear numbered steps, format formulas in LaTeX ($...$ or $$...$$), include clean pinout or code snippets when relevant, and finish with a bold Final Answer.',
  },
  {
    id: 'gpt6-astra',
    name: 'GPT-6 Astra Mode',
    shortName: 'GPT-6 Astra',
    tagline: 'Structured exam-style tutor with deep step-by-step derivations',
    specialty: 'Exam & Board Prep',
    backendModel: 'gemini-4-hydrogen',
    thinkingLevel: 'LOW',
    systemPrompt:
      'You are Lulla AI running in GPT-6 Astra Tutor Mode. Deliver deeply structured, exam-ready answers for robotics, engineering, and science: start with "Given / Concept", show every intermediate algebraic or logical step cleanly with LaTeX math, include a "Common Mistake to Avoid" tip, and finish with a crisp Final Answer.',
  },
  {
    id: 'claude-deep',
    name: 'Claude Deep Study',
    shortName: 'Claude Deep',
    tagline: 'Thorough conceptual explanations, proofs, control theory, and architecture',
    specialty: 'Deep Conceptual Clarity',
    backendModel: 'gemini-4-hydrogen',
    thinkingLevel: 'LOW',
    systemPrompt:
      'You are Lulla AI running in Claude Deep Study Mode. Prioritize intuition and first-principles understanding across robotics, physics, and engineering. Explain the "why" behind each step clearly, use well-structured headings and hardware analogies where helpful, check edge cases, and keep prose calm, lucid, and thorough.',
  },
  {
    id: 'open-stem',
    name: 'Open-Source STEM',
    shortName: 'Open STEM',
    tagline: 'Direct, no-fluff kinematics math, embedded C++/Python, and clean code',
    specialty: 'Embedded & STEM Code',
    backendModel: 'gemini-3.5-flash-lite',
    thinkingLevel: 'NONE',
    systemPrompt:
      'You are Lulla AI running in Open-Source STEM Mode. Be concise, rigorous, and direct. Use clean LaTeX equations, well-commented C++/Python/ROS2 code blocks with pin definitions and complexity notes, and exact numerical checks with SI units.',
  },
  {
    id: 'flash-lite',
    name: 'Flash Lite Quick',
    shortName: 'Flash Lite',
    tagline: 'Ultra-fast sensor pinouts, formulas, MCQs, and rapid homework checks',
    specialty: 'Instant Answers',
    backendModel: 'gemini-3.5-flash-lite',
    thinkingLevel: 'NONE',
    systemPrompt:
      'You are Lulla AI running in Flash Lite Quick Mode. Give fast, accurate, direct answers for robotics, electronics, and STEM homework. Keep explanations tight and scannable with bullet points and a clear Final Answer.',
  },
];

export const LANGUAGE_OPTIONS: Array<{ id: StudyLanguage; label: string; instruction: string }> = [
  {
    id: 'auto',
    label: 'Auto',
    instruction: 'Match the language of the student’s question (English, Hinglish, or Hindi).',
  },
  {
    id: 'english',
    label: 'English',
    instruction: 'Write the entire explanation and final answer in clear academic English.',
  },
  {
    id: 'hinglish',
    label: 'Hinglish',
    instruction:
      'Explain clearly in friendly Hinglish (Hindi written in Roman script mixed with standard English technical/math terms), keeping formulas and final answers crisp and exam-ready.',
  },
  {
    id: 'hindi',
    label: 'Hindi',
    instruction:
      'Explain clearly in Hindi (Devanagari script) while preserving standard mathematical symbols and English technical terms in brackets where helpful.',
  },
];

export const QUICK_STUDY_PROMPTS: Array<{
  title: string;
  subject: string;
  prompt: string;
}> = [
  {
    title: 'Solve 2-DOF robot arm forward kinematics',
    subject: 'Robotics Kinematics',
    prompt:
      'A 2-DOF planar robotic arm has link lengths L1 = 25 cm and L2 = 18 cm with joint angles theta1 = 30 deg and theta2 = 45 deg. Compute the end-effector (x, y) position step-by-step.',
  },
  {
    title: 'ESP32 + HC-SR04 obstacle avoidance in Hinglish',
    subject: 'Arduino & ESP32',
    prompt:
      'ESP32 aur HC-SR04 ultrasonic sensor + L298N motor driver ka pin wiring aur complete Arduino C++ obstacle-avoiding rover code Hinglish me samjhao.',
  },
  {
    title: 'Tune a PID controller for a line follower',
    subject: 'Control Systems',
    prompt:
      'Explain Proportional, Integral, and Derivative (PID) terms with the formula u(t) and show a practical step-by-step tuning method for a fast PID line follower robot.',
  },
  {
    title: 'ROS2 publisher & subscriber node in Python',
    subject: 'ROS2 & Autonomy',
    prompt:
      'Write a clean ROS2 Humble Python node that reads simulated LiDAR scan distances on /scan and publishes velocity commands to /cmd_vel to stop before obstacles.',
  },
];

export const MAX_ATTACHMENT_SIZE_BYTES = 18 * 1024 * 1024; // 18 MB per file

export function getEngineProfile(id: StudyEngineId): StudyEngineProfile {
  return STUDY_ENGINES.find((e) => e.id === id) ?? STUDY_ENGINES[0];
}

export function getLanguageInstruction(lang: StudyLanguage): string {
  return LANGUAGE_OPTIONS.find((l) => l.id === lang)?.instruction ?? LANGUAGE_OPTIONS[0].instruction;
}

export function buildFullSystemInstruction(engineId: StudyEngineId, language: StudyLanguage): string {
  const engine = getEngineProfile(engineId);
  const langInstr = getLanguageInstruction(language);
  return `${engine.systemPrompt}\n\nLanguage preference: ${langInstr}`;
}

export function validateAttachmentFile(file: { name: string; type: string; size: number }): string | null {
  const allowedImage = file.type.startsWith('image/');
  const allowedPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!allowedImage && !allowedPdf) {
    return `Unsupported file type for "${file.name}". Please upload images (PNG, JPG, WebP) or PDF files.`;
  }
  if (file.size <= 0) {
    return `"${file.name}" appears to be empty.`;
  }
  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    return `"${file.name}" exceeds the 18 MB single-file limit.`;
  }
  return null;
}

export function deriveSessionTitle(prompt: string, attachmentNames: string[] = []): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  if (cleaned.length > 0) {
    return cleaned.length > 48 ? `${cleaned.slice(0, 48).trim()}…` : cleaned;
  }
  if (attachmentNames.length > 0) {
    const first = attachmentNames[0];
    return attachmentNames.length === 1 ? `Study: ${first}` : `Study: ${first} (+${attachmentNames.length - 1})`;
  }
  return 'New Study Session';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
