import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { ChatMessage, RoboticsBlueprint, SolvedPdfDocument } from './studyModels';

const PAGE_WIDTH = 595.28; // A4 width in pt
const PAGE_HEIGHT = 841.89; // A4 height in pt
const MARGIN_X = 48;
const MARGIN_TOP = 56;
const MARGIN_BOTTOM = 54;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

const SYMBOL_REPLACEMENTS: Array<[RegExp, string]> = [
  [/[\u2018\u2019]/g, "'"],
  [/[\u201C\u201D]/g, '"'],
  [/[\u2013\u2014]/g, '-'],
  [/\u2026/g, '...'],
  [/\u2022/g, '*'],
  [/\u00D7/g, 'x'],
  [/\u00F7/g, '/'],
  [/\u00B1/g, '+/-'],
  [/\u2264/g, '<='],
  [/\u2265/g, '>='],
  [/\u2260/g, '!='],
  [/\u2248/g, '~='],
  [/\u2192/g, '->'],
  [/\u2190/g, '<-'],
  [/\u21D2/g, '=>'],
  [/\u221A/g, 'sqrt'],
  [/\u03C0/g, 'pi'],
  [/\u03B8/g, 'theta'],
  [/\u03B1/g, 'alpha'],
  [/\u03B2/g, 'beta'],
  [/\u03B3/g, 'gamma'],
  [/\u0394/g, 'Delta'],
  [/\u03A9/g, 'Ohm'],
  [/\u03BC/g, 'u'],
  [/\u00B2/g, '^2'],
  [/\u00B3/g, '^3'],
  [/\u00B0/g, ' deg'],
  [/\u221E/g, 'infinity'],
  [/\u2211/g, 'Sum'],
  [/\u222B/g, 'Integral'],
  [/\u2206/g, 'Delta'],
];

/**
 * StandardFonts in pdf-lib (Helvetica/Courier) use WinAnsi encoding.
 * Convert common math/typographic symbols to clean ASCII and strip non-WinAnsi glyphs
 * so PDF generation never throws encoding errors on Unicode/Hindi/LaTeX output.
 */
export function sanitizeForPdfFont(input: string): string {
  let out = input.replace(/\r\n/g, '\n').replace(/\t/g, '  ');
  for (const [pattern, replacement] of SYMBOL_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  // Remove simple markdown wrappers while keeping readable content
  out = out.replace(/\*\*(.*?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1');
  // Replace remaining non-WinAnsi characters safely
  let safe = '';
  for (let i = 0; i < out.length; i++) {
    const code = out.charCodeAt(i);
    if (code === 10 || (code >= 32 && code <= 126) || (code >= 160 && code <= 255)) {
      safe += out[i];
    } else if (code >= 0x0900 && code <= 0x097f) {
      // Devanagari block fallback marker if present inside a standard font line
      safe += transliterateDevanagariChar(out[i]);
    } else {
      safe += ' ';
    }
  }
  return safe.replace(/[ ]{2,}/g, ' ');
}

const DEVANAGARI_MAP: Record<string, string> = {
  अ: 'a', आ: 'aa', इ: 'i', ई: 'ee', उ: 'u', ऊ: 'oo', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au',
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh',
  ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v',
  श: 'sh', ष: 'sh', स: 's', ह: 'h',
  'ा': 'a', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au',
  'ं': 'n', 'ँ': 'n', 'ः': 'h', '्': '', '।': '.',
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

function transliterateDevanagariChar(ch: string): string {
  return DEVANAGARI_MAP[ch] ?? '';
}

export function wrapTextLines(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const sanitized = sanitizeForPdfFont(text);
  const paragraphs = sanitized.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
        }
        // Break overly long single token if wider than maxWidth
        if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (font.widthOfTextAtSize(chunk + ch, fontSize) <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) {
      lines.push(current);
    }
  }

  return lines.length > 0 ? lines : [''];
}

interface PageCursor {
  pdfDoc: PDFDocument;
  page: PDFPage;
  y: number;
  pageNumber: number;
  fontRegular: PDFFont;
  fontBold: PDFFont;
  fontMono: PDFFont;
  headerTitle: string;
}

function addFormattedPage(cursor: Omit<PageCursor, 'page' | 'y'>, headerTitle: string): PageCursor {
  const page = cursor.pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const pageNumber = cursor.pageNumber + 1;

  // Clean top running header
  page.drawText(sanitizeForPdfFont(headerTitle).slice(0, 72), {
    x: MARGIN_X,
    y: PAGE_HEIGHT - 30,
    size: 8.5,
    font: cursor.fontRegular,
    color: rgb(0.42, 0.47, 0.54),
  });
  page.drawText('Lulla AI Study Sheet', {
    x: PAGE_WIDTH - MARGIN_X - 96,
    y: PAGE_HEIGHT - 30,
    size: 8.5,
    font: cursor.fontBold,
    color: rgb(0.11, 0.31, 0.85),
  });
  page.drawLine({
    start: { x: MARGIN_X, y: PAGE_HEIGHT - 38 },
    end: { x: PAGE_WIDTH - MARGIN_X, y: PAGE_HEIGHT - 38 },
    thickness: 0.75,
    color: rgb(0.86, 0.89, 0.93),
  });

  // Footer
  page.drawLine({
    start: { x: MARGIN_X, y: 38 },
    end: { x: PAGE_WIDTH - MARGIN_X, y: 38 },
    thickness: 0.5,
    color: rgb(0.86, 0.89, 0.93),
  });
  page.drawText(`Page ${pageNumber}`, {
    x: PAGE_WIDTH - MARGIN_X - 38,
    y: 22,
    size: 8.5,
    font: cursor.fontRegular,
    color: rgb(0.42, 0.47, 0.54),
  });

  return {
    ...cursor,
    page,
    y: PAGE_HEIGHT - MARGIN_TOP,
    pageNumber,
    headerTitle,
  };
}

function ensureSpace(cursor: PageCursor, requiredHeight: number): PageCursor {
  if (cursor.y - requiredHeight < MARGIN_BOTTOM) {
    return addFormattedPage(cursor, cursor.headerTitle);
  }
  return cursor;
}

function drawWrappedBlock(
  cursor: PageCursor,
  text: string,
  opts: {
    font: PDFFont;
    size: number;
    lineHeight: number;
    color?: ReturnType<typeof rgb>;
    indent?: number;
  }
): PageCursor {
  const indent = opts.indent ?? 0;
  const lines = wrapTextLines(text, opts.font, opts.size, CONTENT_WIDTH - indent);
  let cur = cursor;
  for (const line of lines) {
    cur = ensureSpace(cur, opts.lineHeight + 2);
    if (line.length > 0) {
      cur.page.drawText(line, {
        x: MARGIN_X + indent,
        y: cur.y,
        size: opts.size,
        font: opts.font,
        color: opts.color ?? rgb(0.09, 0.13, 0.2),
      });
    }
    cur.y -= opts.lineHeight;
  }
  return cur;
}

async function appendSolutionPagesToDoc(
  pdfDoc: PDFDocument,
  doc: SolvedPdfDocument,
  startPageNumber: number
): Promise<void> {
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  let cursor = addFormattedPage(
    {
      pdfDoc,
      pageNumber: startPageNumber,
      fontRegular,
      fontBold,
      fontMono,
      headerTitle: doc.title,
    },
    doc.title
  );

  // Title banner block
  cursor.page.drawRectangle({
    x: MARGIN_X,
    y: cursor.y - 62,
    width: CONTENT_WIDTH,
    height: 70,
    color: rgb(0.94, 0.96, 1),
    borderColor: rgb(0.75, 0.84, 0.98),
    borderWidth: 1,
  });

  const titleLines = wrapTextLines(doc.title, fontBold, 16, CONTENT_WIDTH - 24);
  cursor.page.drawText(titleLines[0] ?? 'Solved Study Sheet', {
    x: MARGIN_X + 14,
    y: cursor.y - 20,
    size: 15,
    font: fontBold,
    color: rgb(0.08, 0.15, 0.34),
  });

  const metaLine = `${doc.subject || 'Study Solutions'}  |  ${doc.questions.length} Solved Questions  |  Generated by Lulla AI`;
  cursor.page.drawText(sanitizeForPdfFont(metaLine).slice(0, 95), {
    x: MARGIN_X + 14,
    y: cursor.y - 42,
    size: 9.5,
    font: fontRegular,
    color: rgb(0.24, 0.33, 0.48),
  });

  cursor.y -= 82;

  if (doc.summary) {
    cursor = drawWrappedBlock(cursor, doc.summary, {
      font: fontRegular,
      size: 10,
      lineHeight: 14.5,
      color: rgb(0.24, 0.29, 0.37),
    });
    cursor.y -= 10;
  }

  for (let i = 0; i < doc.questions.length; i++) {
    const q = doc.questions[i];
    cursor = ensureSpace(cursor, 90);

    // Subtle divider above each question
    cursor.page.drawLine({
      start: { x: MARGIN_X, y: cursor.y + 6 },
      end: { x: PAGE_WIDTH - MARGIN_X, y: cursor.y + 6 },
      thickness: 0.75,
      color: rgb(0.86, 0.89, 0.93),
    });
    cursor.y -= 10;

    // Question header + text
    const qLabel = `${q.number || `Q${i + 1}`}. ${q.questionText}`;
    cursor = drawWrappedBlock(cursor, qLabel, {
      font: fontBold,
      size: 11,
      lineHeight: 15.5,
      color: rgb(0.06, 0.1, 0.18),
    });

    if (q.topic) {
      cursor = drawWrappedBlock(cursor, `Topic: ${q.topic}`, {
        font: fontRegular,
        size: 8.5,
        lineHeight: 12.5,
        color: rgb(0.37, 0.44, 0.54),
      });
    }

    if (q.keyFormula && q.keyFormula.trim()) {
      cursor.y -= 3;
      cursor = drawWrappedBlock(cursor, `Key Formula: ${q.keyFormula}`, {
        font: fontMono,
        size: 9,
        lineHeight: 13.5,
        color: rgb(0.11, 0.31, 0.85),
        indent: 10,
      });
    }

    cursor.y -= 4;
    for (let s = 0; s < q.steps.length; s++) {
      cursor = drawWrappedBlock(cursor, `Step ${s + 1}: ${q.steps[s]}`, {
        font: fontRegular,
        size: 9.8,
        lineHeight: 14.5,
        color: rgb(0.14, 0.18, 0.25),
        indent: 10,
      });
      cursor.y -= 2;
    }

    cursor.y -= 4;
    cursor = ensureSpace(cursor, 28);
    cursor = drawWrappedBlock(cursor, `Final Answer: ${q.finalAnswer}`, {
      font: fontBold,
      size: 10.2,
      lineHeight: 14.5,
      color: rgb(0.02, 0.45, 0.31),
      indent: 10,
    });
    cursor.y -= 12;
  }
}

/**
 * Creates a brand-new, clean A4 Solution Book PDF from a SolvedPdfDocument.
 */
export async function createFreshSolutionPdf(doc: SolvedPdfDocument): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizeForPdfFont(doc.title));
  pdfDoc.setAuthor('Lulla AI Study Studio');
  pdfDoc.setSubject(sanitizeForPdfFont(doc.subject));

  await appendSolutionPagesToDoc(pdfDoc, doc, 0);
  return pdfDoc.save();
}

/**
 * Loads the user's original uploaded PDF, adds a clean "Solved by Lulla AI" stamp
 * on page 1, and appends the complete Solution Pages directly into the same PDF.
 */
export async function createAnnotatedMergedPdf(
  originalPdfBytes: Uint8Array,
  doc: SolvedPdfDocument
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(originalPdfBytes, { ignoreEncryption: true });
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const existingPages = pdfDoc.getPages();

  if (existingPages.length > 0) {
    const firstPage = existingPages[0];
    const { width, height } = firstPage.getSize();
    const stampText = `SOLVED BY LULLA AI (${doc.questions.length} Qs - Solutions Attached)`;
    const stampWidth = fontBold.widthOfTextAtSize(stampText, 8.5) + 16;
    firstPage.drawRectangle({
      x: Math.max(16, width - stampWidth - 20),
      y: height - 30,
      width: stampWidth,
      height: 18,
      color: rgb(0.92, 0.96, 1),
      borderColor: rgb(0.11, 0.31, 0.85),
      borderWidth: 0.8,
    });
    firstPage.drawText(stampText, {
      x: Math.max(24, width - stampWidth - 12),
      y: height - 24,
      size: 8.5,
      font: fontBold,
      color: rgb(0.11, 0.31, 0.85),
    });
  }

  await appendSolutionPagesToDoc(pdfDoc, doc, existingPages.length);
  return pdfDoc.save();
}

/**
 * Exports a Study Chat session into a formatted downloadable PDF.
 */
export async function createChatExportPdf(title: string, messages: ChatMessage[]): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizeForPdfFont(title));
  pdfDoc.setAuthor('Lulla AI Study Studio');

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  let cursor = addFormattedPage(
    {
      pdfDoc,
      pageNumber: 0,
      fontRegular,
      fontBold,
      fontMono,
      headerTitle: title,
    },
    title
  );

  cursor = drawWrappedBlock(cursor, title, {
    font: fontBold,
    size: 16,
    lineHeight: 22,
    color: rgb(0.08, 0.15, 0.34),
  });
  cursor = drawWrappedBlock(cursor, `Exported Study Notes · ${messages.length} messages`, {
    font: fontRegular,
    size: 9.5,
    lineHeight: 14,
    color: rgb(0.42, 0.47, 0.54),
  });
  cursor.y -= 12;

  for (const msg of messages) {
    cursor = ensureSpace(cursor, 48);
    const speaker = msg.role === 'user' ? 'STUDENT QUESTION' : 'LULLA AI SOLUTION';
    cursor = drawWrappedBlock(cursor, speaker, {
      font: fontBold,
      size: 9,
      lineHeight: 13,
      color: msg.role === 'user' ? rgb(0.11, 0.31, 0.85) : rgb(0.02, 0.45, 0.31),
    });
    cursor = drawWrappedBlock(cursor, msg.content, {
      font: fontRegular,
      size: 10,
      lineHeight: 14.5,
      color: rgb(0.1, 0.14, 0.22),
      indent: 6,
    });
    cursor.y -= 12;
  }

  return pdfDoc.save();
}

/**
 * Builds a deterministic, real multi-question Robotics & Mechatronics Sample Worksheet PDF
 * so students can test the PDF Solver end-to-end in 1 click.
 */
export async function generateSampleWorksheetPdf(): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  let y = PAGE_HEIGHT - 64;
  page.drawText('ROBOTICS & MECHATRONICS PRACTICE WORKSHEET', {
    x: MARGIN_X,
    y,
    size: 15,
    font: fontBold,
    color: rgb(0.08, 0.14, 0.28),
  });
  y -= 20;
  page.drawText('Lulla AI Robotics Lab  |  Solve all 4 engineering problems showing steps & units', {
    x: MARGIN_X,
    y,
    size: 10,
    font: fontRegular,
    color: rgb(0.36, 0.42, 0.5),
  });
  y -= 14;
  page.drawLine({
    start: { x: MARGIN_X, y },
    end: { x: PAGE_WIDTH - MARGIN_X, y },
    thickness: 1,
    color: rgb(0.8, 0.84, 0.9),
  });
  y -= 32;

  const sampleQuestions = [
    'Q1. (Forward Kinematics) A 2-DOF planar robotic arm has link lengths L1 = 20 cm and L2 = 15 cm. If joint angles are theta1 = 30 deg and theta2 = 60 deg, calculate the end-effector coordinates (x, y).',
    'Q2. (Actuators & Torque) A 12 V DC gearmotor produces 0.25 N*m torque at 300 RPM. With a 4:1 spur gear reduction (85% efficiency), find the output shaft torque and output speed in RPM.',
    'Q3. (PID Control) A rover wheel velocity PID controller uses Kp = 2.4, Ki = 0.5, Kd = 0.1. If the current error is e = 1.5 m/s, accumulated integral error is 0.8 m, and error rate de/dt = -2.0 m/s^2, compute the control signal u(t).',
    'Q4. (Power Electronics) Two 6 V DC motors drawing 0.8 A each are driven through an L298N H-bridge with a 2.0 V internal voltage drop from a 9 V Li-ion pack. Calculate total current and power dissipated as heat in the driver.',
  ];

  for (const question of sampleQuestions) {
    const lines = wrapTextLines(question, fontRegular, 11, CONTENT_WIDTH);
    for (const line of lines) {
      page.drawText(line, {
        x: MARGIN_X,
        y,
        size: 11,
        font: fontRegular,
        color: rgb(0.1, 0.13, 0.2),
      });
      y -= 17;
    }
    y -= 24;
  }

  return pdfDoc.save();
}

/**
 * Generates a structured A4 Robotics Build Guide PDF (Overview, BOM, Pin Wiring,
 * Ready-to-Flash Code, and Calibration Tips) from an AI-generated RoboticsBlueprint.
 */
export async function createRoboticsBlueprintPdf(
  blueprint: RoboticsBlueprint
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(sanitizeForPdfFont(blueprint.title));
  pdfDoc.setAuthor('Lulla AI Robotics Lab');
  pdfDoc.setSubject(`Robotics Build Guide (${blueprint.platform})`);

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  let cursor = addFormattedPage(
    {
      pdfDoc,
      pageNumber: 0,
      fontRegular,
      fontBold,
      fontMono,
      headerTitle: `Robotics Build: ${blueprint.title}`,
    },
    `Robotics Build: ${blueprint.title}`
  );

  // Header banner
  cursor.page.drawRectangle({
    x: MARGIN_X,
    y: cursor.y - 58,
    width: CONTENT_WIDTH,
    height: 66,
    color: rgb(0.93, 0.96, 1),
    borderColor: rgb(0.72, 0.82, 0.98),
    borderWidth: 1,
  });

  const titleLine = wrapTextLines(blueprint.title, fontBold, 15, CONTENT_WIDTH - 24)[0] ?? 'Robotics Blueprint';
  cursor.page.drawText(titleLine, {
    x: MARGIN_X + 14,
    y: cursor.y - 20,
    size: 14.5,
    font: fontBold,
    color: rgb(0.06, 0.14, 0.34),
  });

  const meta = `Platform: ${blueprint.platform.toUpperCase()}  |  Est. Cost: ${blueprint.estimatedCost || 'Budget Build'}  |  Lulla AI Robotics Lab`;
  cursor.page.drawText(sanitizeForPdfFont(meta).slice(0, 96), {
    x: MARGIN_X + 14,
    y: cursor.y - 40,
    size: 9,
    font: fontRegular,
    color: rgb(0.24, 0.33, 0.48),
  });

  cursor.y -= 78;

  // Overview
  cursor = drawWrappedBlock(cursor, '1. Architecture Overview', {
    font: fontBold,
    size: 11.5,
    lineHeight: 16,
    color: rgb(0.08, 0.15, 0.34),
  });
  cursor = drawWrappedBlock(cursor, blueprint.overview, {
    font: fontRegular,
    size: 9.8,
    lineHeight: 14.5,
    color: rgb(0.16, 0.21, 0.29),
  });
  cursor.y -= 10;

  // Bill of Materials
  cursor = ensureSpace(cursor, 50);
  cursor = drawWrappedBlock(cursor, '2. Bill of Materials (BOM)', {
    font: fontBold,
    size: 11.5,
    lineHeight: 16,
    color: rgb(0.08, 0.15, 0.34),
  });
  for (const item of blueprint.components) {
    const row = `- ${item.qty}x ${item.name} (${item.spec}) — ${item.purpose}`;
    cursor = drawWrappedBlock(cursor, row, {
      font: fontRegular,
      size: 9.5,
      lineHeight: 14,
      indent: 8,
    });
  }
  cursor.y -= 10;

  // Pin-to-Pin Wiring Map
  cursor = ensureSpace(cursor, 50);
  cursor = drawWrappedBlock(cursor, '3. Pin-to-Pin Wiring Map', {
    font: fontBold,
    size: 11.5,
    lineHeight: 16,
    color: rgb(0.08, 0.15, 0.34),
  });
  for (const wire of blueprint.wiring) {
    const line = `${wire.from} -> ${wire.to} [${wire.signal}]${wire.note ? ` (${wire.note})` : ''}`;
    cursor = drawWrappedBlock(cursor, line, {
      font: fontMono,
      size: 8.8,
      lineHeight: 13.5,
      color: rgb(0.11, 0.31, 0.72),
      indent: 8,
    });
  }
  cursor.y -= 10;

  // Firmware / Control Code
  cursor = ensureSpace(cursor, 60);
  cursor = drawWrappedBlock(
    cursor,
    `4. Controller Code (${blueprint.codeLanguage || 'cpp'})`,
    {
      font: fontBold,
      size: 11.5,
      lineHeight: 16,
      color: rgb(0.08, 0.15, 0.34),
    }
  );
  cursor = drawWrappedBlock(cursor, blueprint.code, {
    font: fontMono,
    size: 8.2,
    lineHeight: 12,
    color: rgb(0.12, 0.16, 0.24),
    indent: 8,
  });
  cursor.y -= 10;

  // Calibration & Safety Checklist
  if (blueprint.calibrationTips.length > 0) {
    cursor = ensureSpace(cursor, 48);
    cursor = drawWrappedBlock(cursor, '5. Calibration & Safety Checklist', {
      font: fontBold,
      size: 11.5,
      lineHeight: 16,
      color: rgb(0.02, 0.45, 0.31),
    });
    for (let i = 0; i < blueprint.calibrationTips.length; i++) {
      cursor = drawWrappedBlock(cursor, `${i + 1}. ${blueprint.calibrationTips[i]}`, {
        font: fontRegular,
        size: 9.5,
        lineHeight: 14,
        indent: 8,
      });
    }
  }

  return pdfDoc.save();
}

export function triggerPdfDownload(bytes: Uint8Array, fileName: string): void {
  const safeName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
