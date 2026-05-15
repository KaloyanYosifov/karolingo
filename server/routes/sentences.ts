import { db } from '../db/index'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

export async function handleSentences(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const parts = url.pathname.split('/').filter(Boolean)
  const id = parts[2]

  try {
    if (req.method === 'GET') {
      const rows = db.prepare('SELECT * FROM sentences ORDER BY id').all()
      const sentences = (rows as any[]).map(rowToSentence)
      return new Response(JSON.stringify(sentences), { headers: JSON_HEADERS })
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
      return new Response(JSON.stringify(rowToSentence(created as any)), { status: 201, headers: JSON_HEADERS })
    }

    if (req.method === 'DELETE' && id) {
      db.prepare('DELETE FROM sentences WHERE id = ?').run(id)
      return new Response(null, { status: 204, headers: {} })
    }

    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: JSON_HEADERS })
  } catch (err: unknown) {
    console.error('[sentences]', err)
    return new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500, headers: JSON_HEADERS })
  }
}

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
