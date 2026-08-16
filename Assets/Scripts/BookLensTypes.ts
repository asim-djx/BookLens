/**
 * BookLens Types and Interfaces
 */
export interface BookItem {
  id: string;
  title: string;
  author: string;
  currentPage: number;
  totalPages: number;
  lastReadDate: string;
  pinLocation: vec3 | null;
  pinLabel: string;
}

export interface SavedQuote {
  id: string;
  bookTitle: string;
  quoteText: string;
  definitionOrNote: string;
  page: number;
  dateStr: string;
}

export interface ReadingStats {
  todayMinutes: number;
  currentStreakDays: number;
  lastActiveDate: string;
  totalSessions: number;
}

export interface LookupItem {
  wordOrPhrase: string;
  contextSentence: string;
  definition: string;
  translation: string;
  notes: string;
  pageNumber: number;
}
