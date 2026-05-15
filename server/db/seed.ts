import { db } from './index'
import wordsData from '../../src/data/words.json'
import sentencesData from '../../src/data/sentences.json'
import phrasesData from '../../src/data/phrases.json'

export function seedDatabase() {
  const wordCount = (db.prepare('SELECT COUNT(*) as count FROM words').get() as { count: number }).count
  if (wordCount > 0) return

  const insertWord = db.prepare(`
    INSERT OR IGNORE INTO words
      (id, german, english, part_of_speech, gender, plural, example_sentence, example_translation, category, level, tags, source)
    VALUES
      ($id, $german, $english, $partOfSpeech, $gender, $plural, $exampleSentence, $exampleTranslation, $category, $level, $tags, $source)
  `)

  const insertSentence = db.prepare(`
    INSERT OR IGNORE INTO sentences
      (id, english, german, alternatives, words_json, distractors_json, category, grammar_focus, difficulty, source)
    VALUES
      ($id, $english, $german, $alternatives, $wordsJson, $distractorsJson, $category, $grammarFocus, $difficulty, $source)
  `)

  const insertPhrase = db.prepare(`
    INSERT OR IGNORE INTO phrases
      (id, german, literal_translation, meaning, usage_context, example_sentence, example_translation, category, source)
    VALUES
      ($id, $german, $literalTranslation, $meaning, $usageContext, $exampleSentence, $exampleTranslation, $category, $source)
  `)

  const seedAll = db.transaction(() => {
    for (const w of wordsData as any[]) {
      insertWord.run({
        $id: w.id,
        $german: w.german,
        $english: w.english,
        $partOfSpeech: w.partOfSpeech,
        $gender: w.gender ?? null,
        $plural: w.plural ?? null,
        $exampleSentence: w.exampleSentence ?? null,
        $exampleTranslation: w.exampleTranslation ?? null,
        $category: w.category ?? null,
        $level: w.level ?? 'B1',
        $tags: w.tags ? JSON.stringify(w.tags) : null,
        $source: w.source ?? 'seed',
      })
    }

    for (const s of sentencesData as any[]) {
      insertSentence.run({
        $id: s.id,
        $english: s.english,
        $german: s.german,
        $alternatives: s.alternatives ? JSON.stringify(s.alternatives) : null,
        $wordsJson: JSON.stringify(s.words ?? []),
        $distractorsJson: JSON.stringify(s.distractors ?? []),
        $category: s.category ?? null,
        $grammarFocus: s.grammarFocus ?? null,
        $difficulty: s.difficulty ?? 1,
        $source: s.source ?? 'seed',
      })
    }

    for (const p of phrasesData as any[]) {
      insertPhrase.run({
        $id: p.id,
        $german: p.german,
        $literalTranslation: p.literalTranslation ?? null,
        $meaning: p.meaning ?? null,
        $usageContext: p.usageContext ?? null,
        $exampleSentence: p.exampleSentence ?? null,
        $exampleTranslation: p.exampleTranslation ?? null,
        $category: p.category ?? null,
        $source: p.source ?? 'seed',
      })
    }
  })

  seedAll()
  console.log(`Seeded ${wordsData.length} words, ${sentencesData.length} sentences, ${(phrasesData as any[]).length} phrases`)
}
