// Usage: bun run server/scripts/restoreState.ts <key> [version]
import { STATE_KEYS, isStateKey, listHistory, restoreState } from '../db/stateStore'

const [key, versionArg] = process.argv.slice(2)

if (!key || !isStateKey(key)) {
  console.error(`Usage: restoreState.ts <${STATE_KEYS.join('|')}> [version]`)
  process.exit(1)
}

if (versionArg === undefined) {
  const history = listHistory(key)
  if (history.length === 0) console.log(`No snapshots for ${key}`)
  for (const entry of history) {
    console.log(`${entry.version}\t${entry.savedAt}\t${entry.size} bytes`)
  }
} else {
  const version = Number(versionArg)
  const newVersion = Number.isInteger(version) ? restoreState(key, version) : null
  if (newVersion === null) {
    console.error(`No version ${versionArg} for ${key}`)
    process.exit(1)
  }
  console.log(`Restored ${key} version ${version} as version ${newVersion}`)
}
