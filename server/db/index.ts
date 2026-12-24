import { Database } from 'bun:sqlite'
import { mkdirSync } from 'fs'
import { join } from 'path'

const DATA_DIR = process.env.DATA_DIR ?? join(import.meta.dir, '..', 'data')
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

// Store snapshots
db.run(`
  CREATE TABLE IF NOT EXISTS state_snapshots (
    key TEXT NOT NULL,
    version INTEGER NOT NULL,
    rev TEXT NOT NULL UNIQUE,
    data TEXT,
    saved_at TEXT NOT NULL,
    PRIMARY KEY (key, version)
  )
`)
