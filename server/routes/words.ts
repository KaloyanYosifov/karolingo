import { db } from '../db/index'
import { json, jsonError, pathParts, route } from '../utils/http'

export const handleWords = route('words', async (req) => {
  const id = pathParts(req)[2]

  if (req.method === 'GET') {
    const rows = db.prepare('SELECT * FROM words ORDER BY id').all()
    return json((rows as any[]).map(rowToWord))
  }

  if (req.method === 'POST') {
    const body = await req.json() as any
    const stmt = db.prepare(`
      INSERT INTO words (id, german, english, part_of_speech, gender, plural, example_sentence, example_translation, category, level, tags, source)
      VALUES ($id, $german, $english, $partOfSpeech, $gender, $plural, $exampleSentence, $exampleTranslation, $category, $level, $tags, $source)
    `)
    const newId = body.id ?? `w-${Date.now()}`
    stmt.run({
      $id: newId,
      $german: body.german,
      $english: body.english,
      $partOfSpeech: body.partOfSpeech,
      $gender: body.gender ?? null,
      $plural: body.plural ?? null,
      $exampleSentence: body.exampleSentence ?? null,
      $exampleTranslation: body.exampleTranslation ?? null,
      $category: body.category ?? null,
      $level: body.level ?? 'B1',
      $tags: body.tags ? JSON.stringify(body.tags) : null,
      $source: body.source ?? 'manual',
    })
    const created = db.prepare('SELECT * FROM words WHERE id = ?').get(newId)
    return json(rowToWord(created as any), 201)
  }

  if (req.method === 'DELETE' && id) {
    db.prepare('DELETE FROM words WHERE id = ?').run(id)
    return new Response(null, { status: 204 })
  }

  return jsonError('Not found', 404)
})

function rowToWord(row: any) {
  return {
    id: row.id,
    german: row.german,
    english: row.english,
    partOfSpeech: row.part_of_speech,
    gender: row.gender ?? undefined,
    plural: row.plural ?? undefined,
    exampleSentence: row.example_sentence,
    exampleTranslation: row.example_translation,
    category: row.category,
    level: row.level,
    tags: row.tags ? JSON.parse(row.tags) : undefined,
    source: row.source,
  }
}
