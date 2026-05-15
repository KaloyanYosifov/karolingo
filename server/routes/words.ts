import { db } from '../db/index'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

export async function handleWords(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const parts = url.pathname.split('/').filter(Boolean) // ['api', 'words', <id>]
  const id = parts[2]

  try {
    if (req.method === 'GET') {
      const rows = db.prepare('SELECT * FROM words ORDER BY id').all()
      const words = (rows as any[]).map(rowToWord)
      return new Response(JSON.stringify(words), { headers: JSON_HEADERS })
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
      return new Response(JSON.stringify(rowToWord(created as any)), { status: 201, headers: JSON_HEADERS })
    }

    if (req.method === 'DELETE' && id) {
      db.prepare('DELETE FROM words WHERE id = ?').run(id)
      return new Response(null, { status: 204, headers: {} })
    }

    return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: JSON_HEADERS })
  } catch (err: unknown) {
    console.error('[words]', err)
    return new Response(JSON.stringify({ error: 'Internal server error' }), { status: 500, headers: JSON_HEADERS })
  }
}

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
