export const LLM_BASE_URL = 'http://localhost:6003'
export const LLM_MODEL = 'good-MOE-MTP'
export const LLM_TIMEOUT_MS = 30_000
// Extraction generates far more tokens than chat turns, so it gets a longer leash.
export const EXTRACT_LLM_TIMEOUT_MS = 120_000
export const EXTRACT_TIMEOUT_MS = 15_000
export const EXTRACT_MAX_BODY_BYTES = 5 * 1024 * 1024
export const DICT_TIMEOUT_MS = 10_000
export const DICT_CACHE_TTL_MS = 24 * 60 * 60 * 1000
export const SERVER_PORT = 3001
export const WHISPER_MODEL = process.env.WHISPER_MODEL ?? 'mlx-community/whisper-large-v3-turbo-german-f16-q4'
export const WHISPER_TIMEOUT_MS = 60_000
export const MAX_JSON_BODY_BYTES = 1 * 1024 * 1024
export const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://localhost:4173',
  'http://localhost:3001',
])
