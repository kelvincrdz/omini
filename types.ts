export enum BookFormat {
  EPUB = 'EPUB',
  AO3_HTML = 'AO3_HTML',
  TEXT = 'TEXT'
}

export enum ProcessingStatus {
  IDLE = 'IDLE',
  PARSING = 'PARSING',
  TRANSLATING = 'TRANSLATING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export interface Book {
  id: string;
  title: string;
  author: string;
  coverUrl?: string;
  originalLanguage: string;
  targetLanguage: string;
  status: ProcessingStatus;
  totalChapters: number;
  progress: number; // 0-100 reading progress
  lastRead: number; // Timestamp
  contentMap: Record<string, Chapter>; // chapterId -> Chapter
  chapterOrder: string[]; // Array of chapterIds
}

export interface Chapter {
  id: string;
  title: string;
  originalContent: string; // The canonical HTML
  translatedContent?: string; // The structure-preserved translated HTML
  isTranslated: boolean;
}

export interface TranslationConfig {
  apiKey: string;
  targetLang: string;
}

export interface WorkerMessage {
  type: 'PROGRESS' | 'RESULT' | 'ERROR';
  payload: any;
}