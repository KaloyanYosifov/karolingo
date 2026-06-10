// Coerce plain objects/arrays left over from pre-serializer localStorage data
// back into Map/Set after hydration.
export function reviveMapsAndSets(
  store: Record<string, unknown>,
  spec: { maps?: string[]; sets?: string[] },
) {
  for (const key of spec.maps ?? []) {
    const v = store[key]
    if (!(v instanceof Map)) {
      store[key] = new Map(Object.entries((v as Record<string, unknown>) ?? {}))
    }
  }
  for (const key of spec.sets ?? []) {
    const v = store[key]
    if (!(v instanceof Set)) {
      store[key] = new Set(Array.isArray(v) ? v : [])
    }
  }
}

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
