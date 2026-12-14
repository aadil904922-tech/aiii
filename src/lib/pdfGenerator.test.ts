import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import {
  createAnnotatedMergedPdf,
  createChatExportPdf,
  createFreshSolutionPdf,
  createRoboticsBlueprintPdf,
  generateSampleWorksheetPdf,
  sanitizeForPdfFont,
} from './pdfGenerator';
import type { RoboticsBlueprint, SolvedPdfDocument } from './studyModels';

const SAMPLE_SOLVED_DOC: SolvedPdfDocument = {
  id: 'doc-1',
  title: 'Physics & Algebra Revision Solutions',
  subject: 'Physics & Mathematics',
  summary: 'Complete step-by-step solutions with formulas and final answers verified for exam prep.',
  sourceFileName: 'sample-worksheet.pdf',
  createdAt: Date.now(),
  language: 'hinglish',
  engineId: 'gpt6-astra',
  mode: 'solved-upload',
  questions: [
    {
      number: 'Q1',
      questionText: 'Solve 2x² - 7x + 3 = 0',
      topic: 'Quadratic Equations',
      keyFormula: 'x = (-b ± √(b² - 4ac)) / 2a',
      steps: [
        'Split the middle term: 2x² - 6x - x + 3 = 0',
        'Factor pairs: 2x(x - 3) - 1(x - 3) = 0 -> (2x - 1)(x - 3) = 0',
      ],
      finalAnswer: 'x = 1/2 or x = 3',
    },
    {
      number: 'Q2',
      questionText: 'Find final velocity for a = 4 m/s², t = 6 s from rest (u = 0).',
      topic: 'Kinematics',
      keyFormula: 'v = u + at, s = ut + ½at²',
      steps: ['v = 0 + 4 × 6 = 24 m/s', 's = 0 + 0.5 × 4 × 36 = 72 m'],
      finalAnswer: 'v = 24 m/s, distance s = 72 m',
    },
  ],
};

test('sanitizeForPdfFont converts math and Devanagari Unicode cleanly into WinAnsi-safe text', () => {
  const cleaned = sanitizeForPdfFont('x² + √(π) ≥ 10 → हल');
  assert.ok(cleaned.includes('x^2'));
  assert.ok(cleaned.includes('sqrt(pi)'));
  assert.ok(cleaned.includes('>='));
  assert.ok(cleaned.includes('->'));
});

test('generateSampleWorksheetPdf produces a valid single-page PDF', async () => {
  const bytes = await generateSampleWorksheetPdf();
  assert.ok(bytes.byteLength > 500);
  const header = Buffer.from(bytes.slice(0, 5)).toString('ascii');
  assert.equal(header, '%PDF-');
  const loaded = await PDFDocument.load(bytes);
  assert.equal(loaded.getPageCount(), 1);
});

test('createFreshSolutionPdf generates a valid multi-question PDF', async () => {
  const bytes = await createFreshSolutionPdf(SAMPLE_SOLVED_DOC);
  const loaded = await PDFDocument.load(bytes);
  assert.ok(loaded.getPageCount() >= 1);
});

test('createAnnotatedMergedPdf preserves original pages and appends solution pages', async () => {
  const original = await generateSampleWorksheetPdf();
  const merged = await createAnnotatedMergedPdf(original, SAMPLE_SOLVED_DOC);
  const loaded = await PDFDocument.load(merged);
  assert.ok(loaded.getPageCount() >= 2, 'Merged PDF must contain original page + appended solution pages');
});

test('createChatExportPdf builds a downloadable PDF from chat history', async () => {
  const bytes = await createChatExportPdf('Newton Laws Notes', [
    { id: '1', role: 'user', content: 'Explain F = ma', timestamp: 1000 },
    { id: '2', role: 'assistant', content: 'Force equals mass × acceleration (F = m·a).', timestamp: 2000 },
  ]);
  const loaded = await PDFDocument.load(bytes);
  assert.equal(loaded.getPageCount(), 1);
});

test('createRoboticsBlueprintPdf builds a structured multi-section Robotics Build Guide PDF', async () => {
  const sampleBlueprint: RoboticsBlueprint = {
    id: 'rb-test-1',
    title: 'ESP32 Autonomous Obstacle Rover',
    platform: 'arduino-esp32',
    overview: '2WD rover using HC-SR04 ultrasonic sensor and L298N H-bridge for real-time obstacle avoidance.',
    estimatedCost: '$28 / ₹2,300',
    components: [
      { name: 'ESP32 DevKit v1', qty: '1', spec: '3.3V, Dual-Core', purpose: 'Main MCU' },
      { name: 'HC-SR04', qty: '1', spec: '5V Ultrasonic', purpose: 'Distance measurement' },
    ],
    wiring: [
      { from: 'ESP32 GPIO 5', to: 'HC-SR04 TRIG', signal: 'Digital Out', note: 'Trigger pulse' },
      { from: 'ESP32 GND', to: 'L298N GND', signal: 'GND', note: 'Common ground required' },
    ],
    code: 'void setup() { pinMode(5, OUTPUT); }\nvoid loop() { delay(50); }',
    codeLanguage: 'cpp',
    calibrationTips: ['Verify common ground between Li-ion pack and ESP32.', 'Test motor polarity off the floor first.'],
    createdAt: Date.now(),
  };

  const bytes = await createRoboticsBlueprintPdf(sampleBlueprint);
  assert.ok(bytes.byteLength > 800);
  const loaded = await PDFDocument.load(bytes);
  assert.ok(loaded.getPageCount() >= 1);
});
