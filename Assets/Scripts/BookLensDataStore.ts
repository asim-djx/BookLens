import { BookItem, LookupItem, ReadingStats, SavedQuote } from "./BookLensTypes"

const STORAGE_KEY_BOOKS = "BookLens_SavedBooks_v1"
const STORAGE_KEY_STATS = "BookLens_ReadingStats_v1"
const STORAGE_KEY_QUOTES = "BookLens_SavedQuotes_v1"
const STORAGE_KEY_ACTIVE_BOOK_ID = "BookLens_ActiveBookId_v1"

const DEFAULT_BOOKS: BookItem[] = [
  {
    id: "dune-01",
    title: "Dune",
    author: "Frank Herbert",
    currentPage: 142,
    totalPages: 412,
    lastReadDate: "Today",
    pinLocation: new vec3(25, -10, -120),
    pinLabel: "Reading Desk"
  },
  {
    id: "habits-02",
    title: "Atomic Habits",
    author: "James Clear",
    currentPage: 88,
    totalPages: 320,
    lastReadDate: "Yesterday",
    pinLocation: new vec3(-35, 15, -105),
    pinLabel: "Nightstand"
  },
  {
    id: "ddia-03",
    title: "Designing Data-Intensive Apps",
    author: "Martin Kleppmann",
    currentPage: 215,
    totalPages: 560,
    lastReadDate: "Aug 14",
    pinLocation: null,
    pinLabel: ""
  }
]

const SAMPLE_LOOKUP_ITEMS: LookupItem[] = [
  {
    wordOrPhrase: "Litany Against Fear",
    contextSentence: "I must not fear. Fear is the mind-killer. Fear is the little-death that brings total obliteration.",
    definition: "Bene Gesserit incantation used to suppress panic and retain conscious rationality under intense stress.",
    translation: "Français: « La peur est le destructeur de l'esprit. »",
    notes: "Key theme: mastering perception and overcoming instinctual terror.",
    pageNumber: 142
  },
  {
    wordOrPhrase: "Kwiatkowski Habit Loop",
    contextSentence: "Cue, Craving, Response, and Reward form the four-stage feedback loop of all behavioral routines.",
    definition: "Cognitive framework explaining how automatic neurological patterns are encoded and reinforced.",
    translation: "Español: « Señal, Anhelo, Respuesta y Recompensa »",
    notes: "Make it obvious, attractive, easy, and satisfying.",
    pageNumber: 88
  },
  {
    wordOrPhrase: "Linearizability vs Serializability",
    contextSentence: "Linearizability is a recency guarantee on single objects, while serializability isolates multi-object transactions.",
    definition: "Linearizability = real-time read/write consistency. Serializability = multi-operation ACID transaction isolation.",
    translation: "Deutsch: « Linearisierbarkeit vs. Serialisierbarkeit »",
    notes: "Combining both yields Strict Serializability (CP systems).",
    pageNumber: 215
  }
]

export class BookLensDataStore {
  private static instance: BookLensDataStore
  private books: BookItem[] = []
  private quotes: SavedQuote[] = []
  private stats: ReadingStats = {
    todayMinutes: 35,
    currentStreakDays: 7,
    lastActiveDate: "2026-08-16",
    totalSessions: 14
  }
  private activeBookIndex: number = 0
  private currentLookupIndex: number = 0

  private constructor() {
    this.loadState()
  }

  public static getInstance(): BookLensDataStore {
    if (!BookLensDataStore.instance) {
      BookLensDataStore.instance = new BookLensDataStore()
    }
    return BookLensDataStore.instance
  }

  private loadState(): void {
    let loadedBooks: BookItem[] | null = null
    let loadedStats: ReadingStats | null = null
    let loadedQuotes: SavedQuote[] | null = null
    let loadedActiveId: string | null = null

    try {
      if (global.persistentStorageSystem && global.persistentStorageSystem.store) {
        const store = global.persistentStorageSystem.store
        const rawBooks = store.getString(STORAGE_KEY_BOOKS)
        if (rawBooks && rawBooks.length > 2) {
          const parsed = JSON.parse(rawBooks)
          loadedBooks = parsed.map((b: any) => ({
            id: b.id,
            title: b.title,
            author: b.author,
            currentPage: b.currentPage,
            totalPages: b.totalPages,
            lastReadDate: b.lastReadDate,
            pinLocation: b.pinLocation ? new vec3(b.pinLocation.x, b.pinLocation.y, b.pinLocation.z) : null,
            pinLabel: b.pinLabel || ""
          }))
        }

        const rawStats = store.getString(STORAGE_KEY_STATS)
        if (rawStats && rawStats.length > 2) {
          loadedStats = JSON.parse(rawStats)
        }

        const rawQuotes = store.getString(STORAGE_KEY_QUOTES)
        if (rawQuotes && rawQuotes.length > 2) {
          loadedQuotes = JSON.parse(rawQuotes)
        }

        loadedActiveId = store.getString(STORAGE_KEY_ACTIVE_BOOK_ID)
      }
    } catch (e) {
      print("[BookLensDataStore] Persistent storage read exception, using defaults: " + e)
    }

    this.books = loadedBooks && loadedBooks.length > 0 ? loadedBooks : DEFAULT_BOOKS
    this.stats = loadedStats ? loadedStats : this.stats
    this.quotes = loadedQuotes ? loadedQuotes : [
      {
        id: "q-01",
        bookTitle: "Dune",
        quoteText: "Fear is the mind-killer. Fear is the little-death that brings total obliteration.",
        definitionOrNote: "Bene Gesserit Litany Against Fear",
        page: 142,
        dateStr: "Aug 16"
      }
    ]

    if (loadedActiveId) {
      const idx = this.books.findIndex((b) => b.id === loadedActiveId)
      if (idx >= 0) this.activeBookIndex = idx
    }
  }

  public saveState(): void {
    try {
      if (global.persistentStorageSystem && global.persistentStorageSystem.store) {
        const store = global.persistentStorageSystem.store

        const serializableBooks = this.books.map((b) => ({
          id: b.id,
          title: b.title,
          author: b.author,
          currentPage: b.currentPage,
          totalPages: b.totalPages,
          lastReadDate: b.lastReadDate,
          pinLocation: b.pinLocation ? { x: b.pinLocation.x, y: b.pinLocation.y, z: b.pinLocation.z } : null,
          pinLabel: b.pinLabel
        }))

        store.putString(STORAGE_KEY_BOOKS, JSON.stringify(serializableBooks))
        store.putString(STORAGE_KEY_STATS, JSON.stringify(this.stats))
        store.putString(STORAGE_KEY_QUOTES, JSON.stringify(this.quotes))
        if (this.books[this.activeBookIndex]) {
          store.putString(STORAGE_KEY_ACTIVE_BOOK_ID, this.books[this.activeBookIndex].id)
        }
      }
    } catch (e) {
      print("[BookLensDataStore] Persistent storage write exception: " + e)
    }
  }

  public getBooks(): BookItem[] {
    return this.books
  }

  public getActiveBook(): BookItem {
    if (this.activeBookIndex < 0 || this.activeBookIndex >= this.books.length) {
      this.activeBookIndex = 0
    }
    return this.books[this.activeBookIndex]
  }

  public selectNextBook(): BookItem {
    this.activeBookIndex = (this.activeBookIndex + 1) % this.books.length
    this.saveState()
    return this.getActiveBook()
  }

  public selectPrevBook(): BookItem {
    this.activeBookIndex = (this.activeBookIndex - 1 + this.books.length) % this.books.length
    this.saveState()
    return this.getActiveBook()
  }

  public updatePage(delta: number): BookItem {
    const book = this.getActiveBook()
    book.currentPage = Math.max(1, Math.min(book.totalPages, book.currentPage + delta))
    book.lastReadDate = "Today"
    this.saveState()
    return book
  }

  public setBookPin(location: vec3, label: string): BookItem {
    const book = this.getActiveBook()
    book.pinLocation = location
    book.pinLabel = label
    this.saveState()
    return book
  }

  public clearBookPin(): BookItem {
    const book = this.getActiveBook()
    book.pinLocation = null
    book.pinLabel = ""
    this.saveState()
    return book
  }

  public getStats(): ReadingStats {
    return this.stats
  }

  public addReadingMinutes(minutes: number): ReadingStats {
    this.stats.todayMinutes += minutes
    this.stats.totalSessions += 1
    this.saveState()
    return this.stats
  }

  public getSavedQuotes(): SavedQuote[] {
    return this.quotes
  }

  public saveQuote(quoteText: string, definitionOrNote: string, page: number): SavedQuote {
    const currentBook = this.getActiveBook()
    const newQuote: SavedQuote = {
      id: "q-" + Date.now().toString(),
      bookTitle: currentBook.title,
      quoteText: quoteText,
      definitionOrNote: definitionOrNote,
      page: page,
      dateStr: "Today"
    }
    this.quotes.unshift(newQuote)
    this.saveState()
    return newQuote
  }

  public deleteQuote(index: number): void {
    if (index >= 0 && index < this.quotes.length) {
      this.quotes.splice(index, 1)
      this.saveState()
    }
  }

  public getCurrentLookupItem(): LookupItem {
    return SAMPLE_LOOKUP_ITEMS[this.currentLookupIndex % SAMPLE_LOOKUP_ITEMS.length]
  }

  public nextLookupItem(): LookupItem {
    this.currentLookupIndex = (this.currentLookupIndex + 1) % SAMPLE_LOOKUP_ITEMS.length
    return this.getCurrentLookupItem()
  }
}
