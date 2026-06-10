import { db } from '../db/index'
import { json, jsonError, pathParts, route } from '../utils/http'

export const handlePhrases = route('phrases', async (req) => {
  const parts = pathParts(req) // ['api', 'phrases', <id>, 'bookmark']
  const id = parts[2]
  const action = parts[3]

  // POST /api/phrases/:id/bookmark
  if (req.method === 'POST' && id && action === 'bookmark') {
    const existing = db.prepare('SELECT phrase_id FROM phrase_bookmarks WHERE phrase_id = ?').get(id)
    if (existing) {
      db.prepare('DELETE FROM phrase_bookmarks WHERE phrase_id = ?').run(id)
      return json({ bookmarked: false })
    } else {
      db.prepare('INSERT INTO phrase_bookmarks (phrase_id) VALUES (?)').run(id)
      return json({ bookmarked: true })
    }
  }

  if (req.method === 'GET') {
    const rows = db.prepare(`
      SELECT p.*, CASE WHEN pb.phrase_id IS NOT NULL THEN 1 ELSE 0 END as bookmarked
      FROM phrases p
      LEFT JOIN phrase_bookmarks pb ON p.id = pb.phrase_id
      ORDER BY p.id
    `).all()
    return json((rows as any[]).map(rowToPhrase))
  }

  if (req.method === 'POST') {
    const body = await req.json() as any
    const stmt = db.prepare(`
      INSERT INTO phrases (id, german, literal_translation, meaning, usage_context, example_sentence, example_translation, category, source)
      VALUES ($id, $german, $literalTranslation, $meaning, $usageContext, $exampleSentence, $exampleTranslation, $category, $source)
    `)
    const newId = body.id ?? `p-${Date.now()}`
    stmt.run({
      $id: newId,
      $german: body.german,
      $literalTranslation: body.literalTranslation ?? null,
      $meaning: body.meaning ?? null,
      $usageContext: body.usageContext ?? null,
      $exampleSentence: body.exampleSentence ?? null,
      $exampleTranslation: body.exampleTranslation ?? null,
      $category: body.category ?? null,
      $source: body.source ?? 'manual',
    })
    const created = db.prepare(`
      SELECT p.*, 0 as bookmarked FROM phrases p WHERE p.id = ?
    `).get(newId)
    return json(rowToPhrase(created as any), 201)
  }

  if (req.method === 'DELETE' && id) {
    db.prepare('DELETE FROM phrases WHERE id = ?').run(id)
    return new Response(null, { status: 204 })
  }

  return jsonError('Not found', 404)
})

function rowToPhrase(row: any) {
  return {
    id: row.id,
    german: row.german,
    literalTranslation: row.literal_translation,
    meaning: row.meaning,
    usageContext: row.usage_context,
    exampleSentence: row.example_sentence,
    exampleTranslation: row.example_translation,
    category: row.category,
    source: row.source,
    bookmarked: row.bookmarked === 1,
  }
}
