import type {
  ChatSession,
  RoboticsBlueprint,
  SolvedPdfDocument,
  StudyEngineId,
  StudyLanguage,
} from './studyModels';

const CHATS_KEY = 'lulla_ai_chat_sessions_v1';
const PDFS_KEY = 'lulla_ai_solved_pdfs_v1';
const BLUEPRINTS_KEY = 'lulla_ai_robotics_blueprints_v1';
const PREFS_KEY = 'lulla_ai_preferences_v2';

export interface UserPreferences {
  theme: 'light' | 'dark';
  engineId: StudyEngineId;
  language: StudyLanguage;
}

const DEFAULT_PREFS: UserPreferences = {
  theme: 'dark',
  engineId: 'lulla-gemini',
  language: 'auto',
};

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      engineId: parsed.engineId || 'lulla-gemini',
      language: parsed.language || 'auto',
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors
  }
}

export function loadChatSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(CHATS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveChatSessions(sessions: ChatSession[]): void {
  try {
    // Strip large image data URLs from older messages if needed to stay within localStorage limits
    const safeSessions = sessions.slice(0, 40).map((s) => ({
      ...s,
      messages: s.messages.map((m) => ({
        ...m,
        attachments: m.attachments?.map((a) => ({
          id: a.id,
          name: a.name,
          mimeType: a.mimeType,
          size: a.size,
        })),
      })),
    }));
    localStorage.setItem(CHATS_KEY, JSON.stringify(safeSessions));
  } catch {
    // Ignore quota errors
  }
}

export function loadSolvedPdfs(): SolvedPdfDocument[] {
  try {
    const raw = localStorage.getItem(PDFS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSolvedPdfs(docs: SolvedPdfDocument[]): void {
  try {
    localStorage.setItem(PDFS_KEY, JSON.stringify(docs.slice(0, 40)));
  } catch {
    // Ignore quota errors
  }
}

export function loadRoboticsBlueprints(): RoboticsBlueprint[] {
  try {
    const raw = localStorage.getItem(BLUEPRINTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRoboticsBlueprints(blueprints: RoboticsBlueprint[]): void {
  try {
    localStorage.setItem(BLUEPRINTS_KEY, JSON.stringify(blueprints.slice(0, 20)));
  } catch {
    // Ignore quota errors
  }
}

export function exportWorkspaceBackup(
  sessions: ChatSession[],
  pdfs: SolvedPdfDocument[]
): string {
  return JSON.stringify(
    {
      app: 'Lulla AI',
      exportedAt: new Date().toISOString(),
      sessions,
      solvedPdfs: pdfs,
    },
    null,
    2
  );
}
