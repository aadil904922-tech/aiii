import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFullSystemInstruction,
  deriveSessionTitle,
  formatFileSize,
  getEngineProfile,
  MAX_ATTACHMENT_SIZE_BYTES,
  QUICK_STUDY_PROMPTS,
  ROBOTICS_BLUEPRINT_PRESETS,
  ROBOTICS_PLATFORMS,
  STUDY_ENGINES,
  validateAttachmentFile,
} from './studyModels';

test('study engine catalog includes Robotics Core and all requested personas mapped to valid Gemini models', () => {
  assert.equal(STUDY_ENGINES.length, 5);
  const roboticsCore = getEngineProfile('lulla-gemini');
  assert.equal(roboticsCore.name, 'Lulla Robotics Core');
  assert.equal(roboticsCore.backendModel, 'gemini-3.5-flash-lite');

  const astra = getEngineProfile('gpt6-astra');
  assert.equal(astra.backendModel, 'gemini-4-hydrogen');
  assert.equal(astra.thinkingLevel, 'LOW');

  const lite = getEngineProfile('flash-lite');
  assert.equal(lite.backendModel, 'gemini-3.5-flash-lite');
});

test('robotics platforms, presets, and starter prompts are populated', () => {
  assert.ok(ROBOTICS_PLATFORMS.length >= 4);
  assert.ok(ROBOTICS_BLUEPRINT_PRESETS.length >= 3);
  assert.equal(QUICK_STUDY_PROMPTS.length, 4);
  assert.equal(QUICK_STUDY_PROMPTS[0].subject, 'Robotics Kinematics');
});

test('system instruction combines engine pedagogy and language instruction', () => {
  const prompt = buildFullSystemInstruction('claude-deep', 'hinglish');
  assert.match(prompt, /Claude Deep Study Mode/);
  assert.match(prompt, /Hinglish/);
});

test('validateAttachmentFile accepts images and PDFs and rejects unsupported or oversized files', () => {
  assert.equal(
    validateAttachmentFile({ name: 'notes.pdf', type: 'application/pdf', size: 1024 }),
    null
  );
  assert.equal(
    validateAttachmentFile({ name: 'board.jpg', type: 'image/jpeg', size: 2048 }),
    null
  );
  assert.notEqual(
    validateAttachmentFile({ name: 'archive.zip', type: 'application/zip', size: 500 }),
    null
  );
  assert.notEqual(
    validateAttachmentFile({
      name: 'huge.pdf',
      type: 'application/pdf',
      size: MAX_ATTACHMENT_SIZE_BYTES + 1,
    }),
    null
  );
});

test('deriveSessionTitle truncates long prompts and handles attachment-only prompts', () => {
  const longTitle = deriveSessionTitle(
    'Please derive Maxwell equations from first principles and explain displacement current in detail'
  );
  assert.ok(longTitle.length <= 50);
  assert.ok(longTitle.endsWith('…'));

  assert.equal(deriveSessionTitle('', ['exam-paper.pdf']), 'Study: exam-paper.pdf');
  assert.equal(
    deriveSessionTitle('   ', ['page1.jpg', 'page2.jpg']),
    'Study: page1.jpg (+1)'
  );
});

test('formatFileSize formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(3 * 1024 * 1024), '3.0 MB');
});
