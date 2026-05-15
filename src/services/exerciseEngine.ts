import type { Sentence, Word, ExerciseProgress, SessionResult, SessionSummary, ExerciseType, ColloquialPhrase } from '@/types'

export interface ExerciseItem {
  id: string
  type: ExerciseType
  sentence: Sentence
  words: Word[]
}

export interface SentenceBuildExercise {
  tiles: Word[]
  correctAnswer: string
  englishPrompt: string
}

export interface MatchExercise {
  german: Word[]
  english: Word[]
}

export interface FillBlankExercise {
  sentenceWithBlank: string
  options: Word[]
  correctWordId: string
  blankIndex: number
}

export function selectExercises(
  sentences: Sentence[],
  words: Word[],
  settings: { exerciseSessionSize: number; reviewRatio: number; preferredCategories?: string[] },
  progress: ExerciseProgress[],
): ExerciseItem[] {
  const wordMap = new Map(words.map((w) => [w.id, w]))
  const sessionSize = settings.exerciseSessionSize

  const reviewIds = new Set(progress.filter((p) => p.needsReview).map((p) => p.exerciseId))
  const reviewCount = Math.round(sessionSize * settings.reviewRatio)

  let filteredSentences = sentences
  if (settings.preferredCategories && settings.preferredCategories.length > 0) {
    const cat = settings.preferredCategories
    const catFiltered = sentences.filter((s) => cat.includes(s.category))
    if (catFiltered.length > 0) filteredSentences = catFiltered
  }

  const reviewItems: ExerciseItem[] = filteredSentences
    .filter((s) => reviewIds.has(s.id))
    .slice(0, reviewCount)
    .map((s) => ({
      id: s.id,
      type: 'sentence-build' as ExerciseType,
      sentence: s,
      words: s.words.map((id) => wordMap.get(id)).filter(Boolean) as Word[],
    }))

  const reviewIdSet = new Set(reviewItems.map((e) => e.id))
  const remaining = shuffle(filteredSentences.filter((s) => !reviewIdSet.has(s.id)))
  const needed = sessionSize - reviewItems.length

  const typeDist = assignExerciseTypes(needed)
  const newItems: ExerciseItem[] = remaining.slice(0, needed).map((s, i) => ({
    id: s.id,
    type: typeDist[i] ?? 'sentence-build',
    sentence: s,
    words: s.words.map((id) => wordMap.get(id)).filter(Boolean) as Word[],
  }))

  return shuffle([...reviewItems, ...newItems])
}

export function generateSentenceBuild(sentence: Sentence, words: Word[]): SentenceBuildExercise {
  const wordMap = new Map(words.map((w) => [w.id, w]))
  const tokens = sentence.german.split(/\s+/).filter(Boolean)
  const sentenceTiles = tokens.map((token, i) => tokenToWord(token, `sb-${sentence.id}-${i}`, sentence))
  const distractorTiles = buildDistractorTiles(sentence.distractors, wordMap, sentence.id, tokens)

  return {
    tiles: shuffle([...sentenceTiles, ...distractorTiles]),
    correctAnswer: sentence.german,
    englishPrompt: sentence.english,
  }
}

export function checkAnswer(userAnswer: string, correctAnswers: string[]): boolean {
  const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
  const normalized = normalize(userAnswer)
  return correctAnswers.some((a) => normalize(a) === normalized)
}

export function scoreSession(results: SessionResult[]): SessionSummary {
  const correct = results.filter((r) => r.correct).length
  return {
    total: results.length,
    correct,
    accuracy: results.length > 0 ? correct / results.length : 0,
    mistakes: results.filter((r) => !r.correct),
    completedAt: new Date().toISOString(),
  }
}

export function generateMatchExercise(words: Word[], count: number): MatchExercise {
  const selected = shuffle(words).slice(0, count)
  return {
    german: shuffle([...selected]),
    english: shuffle([...selected]),
  }
}

export function generateFillBlank(
  sentence: Sentence,
  words: Word[],
): FillBlankExercise | null {
  const wordMap = new Map(words.map((w) => [w.id, w]))
  const sentenceWords = sentence.words.map((id) => wordMap.get(id)).filter(Boolean) as Word[]
  if (sentenceWords.length === 0) return null

  const targetWord = sentenceWords[Math.floor(Math.random() * sentenceWords.length)]
  const parts = sentence.german.split(/\s+/)
  const blankIndex = parts.findIndex((p) => p.toLowerCase().includes(targetWord.german.toLowerCase().split(' ').pop() ?? ''))

  if (blankIndex === -1) return null

  parts[blankIndex] = '___'
  const sentenceWithBlank = parts.join(' ')

  const distractors = sentence.distractors
    .map((id) => wordMap.get(id))
    .filter(Boolean)
    .slice(0, 3) as Word[]

  const options = shuffle([targetWord, ...distractors]).slice(0, 4)

  return {
    sentenceWithBlank,
    options,
    correctWordId: targetWord.id,
    blankIndex,
  }
}

export function generateReverseExercise(sentence: Sentence, words: Word[]): SentenceBuildExercise {
  const wordMap = new Map(words.map((w) => [w.id, w]))
  const tokens = sentence.english.split(/\s+/).filter(Boolean)
  const sentenceTiles = tokens.map((token, i) => tokenToWord(token, `rv-${sentence.id}-${i}`, sentence, true))
  const distractorTiles = buildDistractorTiles(sentence.distractors, wordMap, `rv-${sentence.id}`, tokens, true)

  return {
    tiles: shuffle([...sentenceTiles, ...distractorTiles]),
    correctAnswer: sentence.english,
    englishPrompt: sentence.german,
  }
}

export function generatePhraseExercise(phrase: ColloquialPhrase, allWords: Word[]): SentenceBuildExercise {
  const words = allWords.slice(0, 6)
  const exampleWords = phrase.exampleSentence.split(/\s+/).map((token, i) => ({
    id: `phrase-${phrase.id}-${i}`,
    german: token,
    english: token,
    partOfSpeech: 'other' as const,
    exampleSentence: phrase.exampleSentence,
    exampleTranslation: phrase.exampleTranslation,
    category: phrase.category as Word['category'],
    level: 'B1' as const,
    source: 'seed' as const,
  }))
  const distractors = shuffle(words).slice(0, 3).map((w, i) => ({
    ...w,
    id: `phrase-distractor-${phrase.id}-${i}`,
  }))

  return {
    tiles: shuffle([...exampleWords, ...distractors]),
    correctAnswer: phrase.exampleSentence,
    englishPrompt: phrase.exampleTranslation,
  }
}

function tokenToWord(token: string, id: string, sentence: Sentence, useEnglish = false): Word {
  return {
    id,
    german: token,
    english: token,
    partOfSpeech: 'other',
    exampleSentence: sentence.german,
    exampleTranslation: sentence.english,
    category: sentence.category,
    level: 'B1',
    source: sentence.source,
  }
}

function buildDistractorTiles(
  distractorIds: string[],
  wordMap: Map<string, Word>,
  prefix: string,
  existingTokens: string[],
  useEnglish = false,
): Word[] {
  const existingSet = new Set(existingTokens.map((t) => t.toLowerCase()))
  const tiles: Word[] = []
  for (const id of distractorIds) {
    const word = wordMap.get(id)
    if (!word) continue
    const text = useEnglish ? word.english : word.german
    const token = text.split(/\s+/)[0]
    if (!existingSet.has(token.toLowerCase())) {
      tiles.push({ ...word, id: `${prefix}-d-${id}`, german: token, english: token })
    }
  }
  return tiles
}

function assignExerciseTypes(count: number): ExerciseType[] {
  const types: ExerciseType[] = []
  for (let i = 0; i < count; i++) {
    const roll = i % 5
    if (roll < 2) types.push('sentence-build')
    else if (roll === 2) types.push('match')
    else if (roll === 3) types.push('fill-blank')
    else types.push('reverse')
  }
  return shuffle(types)
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
