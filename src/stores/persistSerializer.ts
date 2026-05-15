export const mapSetSerializer = {
  serialize(value: unknown): string {
    return JSON.stringify(value, (_, v) => {
      if (v instanceof Map) return { __type: 'Map', entries: [...v.entries()] }
      if (v instanceof Set) return { __type: 'Set', values: [...v.values()] }
      return v
    })
  },
  deserialize(value: string): unknown {
    return JSON.parse(value, (_, v: unknown) => {
      if (v && typeof v === 'object' && (v as Record<string, unknown>).__type === 'Map')
        return new Map((v as { entries: [unknown, unknown][] }).entries)
      if (v && typeof v === 'object' && (v as Record<string, unknown>).__type === 'Set')
        return new Set((v as { values: unknown[] }).values)
      return v
    })
  },
}
