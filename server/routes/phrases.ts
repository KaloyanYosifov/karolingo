import { db } from '../db/index'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

export async function handlePhrases(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const parts = url.pathname.split('/').filter(Boolean) // ['api', 'phrases', <id>, 'bookmark']
  const id = parts[2]
  const action = parts[3]

  try {
    // POST /api/phrases/:id/bookmark
    if (req.method === 'POST' && id && action === 'bookmark') {
      const existing = db.prepare('SELECT phrase_id FROM phrase_bookmarks WHERE phrase_id = ?').get(id)
      if (existing) {
        db.prepare('DELETE FROM phrase_bookmarks WHERE phrase_id = ?').run(id)
        return new Response(JSON.stringify({ bookmarked: false }), { headers: JSON_HEADERS })
      } else {
        db.prepare('INSERT INTO phrase_bookmarks (phrase_id) VALUES (?)').run(id)
        return new Response(JSON.stringify({ bookmarked: true }), { headers: JSON_HEADERS })
      }
    }

    if (req.method === 'GET') {
      const rows = db.prepare(`
        SELECT p.*, CASE WHEN pb.phrase_id IS NOT NULL THEN 1 ELSE 0 END as bookmarked
        FROM phrases p
        LEFT JOIN phrase_bookmarks pb ON p.id = pb.phrase_id
        ORDER BY p.id
      `).all()
      const phrases = (rows as any[]).map(rowToPhrase)
      return new Response(JSON.stringify(phrases), { headers: JSON_HEADERS })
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
      return new Response(JSON.stringify(rowToPhrase(created as any)), { status: 201, headers: JSON_HEADERS })
    }

    if (req.method === 'DELETE' && id) {
      db.prepare('DELETE FROM phrases WHERE id = ?').run(id)
      return new Response(null, { status: 204, headers: {} })
    }

    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: JSON_HEADERS })
  } catch (err: unknown) {
    console.error('[phrases]', err)
    return new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500, headers: JSON_HEADERS })
  }
}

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
