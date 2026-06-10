import { Database } from 'bun:sqlite'
import { mkdirSync } from 'fs'
import { join } from 'path'

const DATA_DIR = join(import.meta.dir, '..', 'data')
mkdirSync(DATA_DIR, { recursive: true })

const DB_PATH = join(DATA_DIR, 'app.db')

export const db = new Database(DB_PATH)

db.run('PRAGMA journal_mode=WAL')
db.run('PRAGMA foreign_keys=ON')

// Words
db.run(`
  CREATE TABLE IF NOT EXISTS words (
    id TEXT PRIMARY KEY,
    german TEXT NOT NULL,
    english TEXT NOT NULL,
    part_of_speech TEXT NOT NULL,
    gender TEXT,
    plural TEXT,
    example_sentence TEXT,
    example_translation TEXT,
    category TEXT,
    level TEXT DEFAULT 'B1',
    tags TEXT,
    source TEXT DEFAULT 'seed',
    created_at TEXT DEFAULT (datetime('now'))
  )
`)

// Sentences
db.run(`
  CREATE TABLE IF NOT EXISTS sentences (
    id TEXT PRIMARY KEY,
    english TEXT NOT NULL,
    german TEXT NOT NULL,
    alternatives TEXT,
    words_json TEXT NOT NULL,
    distractors_json TEXT NOT NULL,
    category TEXT,
    grammar_focus TEXT,
    difficulty INTEGER DEFAULT 1,
    source TEXT DEFAULT 'seed',
    created_at TEXT DEFAULT (datetime('now'))
  )
`)

// Phrases
db.run(`
  CREATE TABLE IF NOT EXISTS phrases (
    id TEXT PRIMARY KEY,
    german TEXT NOT NULL,
    literal_translation TEXT,
    meaning TEXT,
    usage_context TEXT,
    example_sentence TEXT,
    example_translation TEXT,
    category TEXT,
    source TEXT DEFAULT 'seed',
    created_at TEXT DEFAULT (datetime('now'))
  )
`)

// Phrase bookmarks
db.run(`
  CREATE TABLE IF NOT EXISTS phrase_bookmarks (
    phrase_id TEXT PRIMARY KEY REFERENCES phrases(id) ON DELETE CASCADE,
    created_at TEXT DEFAULT (datetime('now'))
  )
`)

// Flashcard decks
db.run(`
  CREATE TABLE IF NOT EXISTS flashcard_decks (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    is_auto_generated INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  )
`)

// Flashcards
db.run(`
  CREATE TABLE IF NOT EXISTS flashcards (
    id TEXT PRIMARY KEY,
    front TEXT NOT NULL,
    back TEXT NOT NULL,
    deck_id TEXT REFERENCES flashcard_decks(id) ON DELETE CASCADE,
    interval REAL DEFAULT 0,
    repetition INTEGER DEFAULT 0,
    efactor REAL DEFAULT 2.5,
    due_date TEXT,
    source_type TEXT DEFAULT 'manual',
    source_id TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  )
`)

// Agents
db.run(`
  CREATE TABLE IF NOT EXISTS agents (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    persona TEXT,
    avatar TEXT,
    is_default INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  )
`)

// Messages
db.run(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    agent_id TEXT REFERENCES agents(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    timestamp TEXT,
    corrections_status TEXT
  )
`)

// Correction payloads
db.run(`
  CREATE TABLE IF NOT EXISTS correction_payloads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    message_id INTEGER REFERENCES messages(id) ON DELETE CASCADE,
    has_errors INTEGER DEFAULT 0,
    overall_feedback TEXT DEFAULT ''
  )
`)

// Correction errors
db.run(`
  CREATE TABLE IF NOT EXISTS correction_errors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payload_id INTEGER REFERENCES correction_payloads(id) ON DELETE CASCADE,
    original TEXT,
    corrected TEXT,
    explanation TEXT,
    category TEXT,
    start_index INTEGER,
    end_index INTEGER
  )
`)

// Mistakes
db.run(`
  CREATE TABLE IF NOT EXISTS mistakes (
    id TEXT PRIMARY KEY,
    agent_id TEXT REFERENCES agents(id) ON DELETE CASCADE,
    mistake TEXT NOT NULL,
    correction TEXT NOT NULL,
    rule TEXT,
    category TEXT,
    timestamp TEXT,
    reviewed_count INTEGER DEFAULT 0
  )
`)

// Exercise progress
db.run(`
  CREATE TABLE IF NOT EXISTS exercise_progress (
    exercise_id TEXT PRIMARY KEY,
    exercise_type TEXT,
    attempts INTEGER DEFAULT 0,
    correct_count INTEGER DEFAULT 0,
    last_attempted TEXT,
    needs_review INTEGER DEFAULT 0
  )
`)

// Session history
db.run(`
  CREATE TABLE IF NOT EXISTS session_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    total INTEGER,
    correct INTEGER,
    accuracy REAL,
    completed_at TEXT
  )
`)

// Session results
db.run(`
  CREATE TABLE IF NOT EXISTS session_results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER REFERENCES session_history(id) ON DELETE CASCADE,
    exercise_id TEXT,
    exercise_type TEXT,
    correct INTEGER,
    user_answer TEXT,
    correct_answer TEXT
  )
`)

// Settings
db.run(`
  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY DEFAULT 1,
    exercise_session_size INTEGER DEFAULT 10,
    review_ratio REAL DEFAULT 0.3,
    preferred_categories TEXT,
    active_agent_id TEXT DEFAULT 'herr-streng',
    corrections_enabled INTEGER DEFAULT 1
  )
`)

db.run(`INSERT OR IGNORE INTO settings(id) VALUES(1)`)

// Agents are managed client-side; make sure a row exists before
// inserting anything that references agents(id). When the client sends the
// agent's display name, store it so the row isn't just an id stub.
export function ensureAgent(agentId: string, name?: string) {
  db.prepare('INSERT OR IGNORE INTO agents (id, name) VALUES (?, ?)').run(agentId, name ?? agentId)
  if (name) {
    db.prepare('UPDATE agents SET name = ? WHERE id = ?').run(name, agentId)
  }
}
