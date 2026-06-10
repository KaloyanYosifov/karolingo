import { db } from '../db/index'
import { json, jsonError, pathParts, route } from '../utils/http'

export const handleSentences = route('sentences', async (req) => {
  const id = pathParts(req)[2]

  if (req.method === 'GET') {
    const rows = db.prepare('SELECT * FROM sentences ORDER BY id').all()
    return json((rows as any[]).map(rowToSentence))
  }

  if (req.method === 'POST') {
    const body = await req.json() as any
    const stmt = db.prepare(`
      INSERT INTO sentences (id, english, german, alternatives, words_json, distractors_json, category, grammar_focus, difficulty, source)
      VALUES ($id, $english, $german, $alternatives, $wordsJson, $distractorsJson, $category, $grammarFocus, $difficulty, $source)
    `)
    const newId = body.id ?? `s-${Date.now()}`
    stmt.run({
      $id: newId,
      $english: body.english,
      $german: body.german,
      $alternatives: body.alternatives ? JSON.stringify(body.alternatives) : null,
      $wordsJson: JSON.stringify(body.words ?? []),
      $distractorsJson: JSON.stringify(body.distractors ?? []),
      $category: body.category ?? null,
      $grammarFocus: body.grammarFocus ?? null,
      $difficulty: body.difficulty ?? 1,
      $source: body.source ?? 'manual',
    })
    const created = db.prepare('SELECT * FROM sentences WHERE id = ?').get(newId)
    return json(rowToSentence(created as any), 201)
  }

  if (req.method === 'DELETE' && id) {
    db.prepare('DELETE FROM sentences WHERE id = ?').run(id)
    return new Response(null, { status: 204 })
  }

  return jsonError('Not found', 404)
})

function rowToSentence(row: any) {
  return {
    id: row.id,
    english: row.english,
    german: row.german,
    alternatives: row.alternatives ? JSON.parse(row.alternatives) : undefined,
    words: JSON.parse(row.words_json),
    distractors: JSON.parse(row.distractors_json),
    category: row.category,
    grammarFocus: row.grammar_focus ?? undefined,
    difficulty: row.difficulty,
    source: row.source,
  }
}
