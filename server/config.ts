// The LLM is Claude, called through the Claude Code CLI (`claude -p`).
export const CLAUDE_BIN = process.env.CLAUDE_BIN ?? 'claude'
export const LLM_MODEL = process.env.LLM_MODEL ?? 'claude-opus-5-5'
export const LLM_EFFORT = process.env.LLM_EFFORT ?? 'low'
export const LLM_TIMEOUT_MS = 90_000
// Extraction generates far more tokens than chat turns, so it gets a longer leash.
export const EXTRACT_LLM_TIMEOUT_MS = 180_000
export const EXTRACT_TIMEOUT_MS = 15_000
export const EXTRACT_MAX_BODY_BYTES = 5 * 1024 * 1024
export const DICT_TIMEOUT_MS = 10_000
export const DICT_CACHE_TTL_MS = 24 * 60 * 60 * 1000
export const SERVER_PORT = 3001
// The built app. Without it, the server answers only /api/ and Vite serves the app.
export const STATIC_DIR = process.env.STATIC_DIR
export const WHISPER_MODEL = process.env.WHISPER_MODEL ?? 'mlx-community/whisper-large-v3-turbo-german-f16-q4'
export const WHISPER_TIMEOUT_MS = 60_000
export const MAX_JSON_BODY_BYTES = 1 * 1024 * 1024
export const MAX_STATE_BODY_BYTES = 10 * 1024 * 1024
export const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://localhost:4173',
  'http://localhost:3001',
])
