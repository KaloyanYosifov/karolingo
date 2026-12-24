import { describe, it, expect, vi, beforeEach } from 'vitest'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'

const spawn = vi.fn()
vi.mock('node:child_process', () => {
  const mod = { spawn: (...args: unknown[]) => spawn(...args) }
  return { ...mod, default: mod }
})

const { toPrompt, runClaude, ClaudeError } = await import('../../../server/utils/claude')

function fakeChild() {
  const child = Object.assign(new EventEmitter(), {
    stdout: new PassThrough(),
    stderr: new PassThrough(),
    stdin: { end: vi.fn() },
    kill: vi.fn(),
  })
  return child
}

const line = (obj: unknown) => JSON.stringify(obj) + '\n'
const delta = (text: string) =>
  line({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })

beforeEach(() => {
  spawn.mockReset()
})

describe('toPrompt', () => {
  it('uses a single user message as the prompt', () => {
    expect(toPrompt([{ role: 'system', content: 'S' }, { role: 'user', content: 'Hallo' }])).toEqual({
      system: 'S',
      prompt: 'Hallo',
    })
  })

  it('drops an empty <think> prefill', () => {
    const out = toPrompt([
      { role: 'user', content: 'Hallo' },
      { role: 'assistant', content: '<think>\n</think>\n' },
    ])
    expect(out.prompt).toBe('Hallo')
  })

  it('wraps a multi-turn history in a transcript', () => {
    const out = toPrompt([
      { role: 'user', content: 'A' },
      { role: 'assistant', content: 'B' },
      { role: 'user', content: 'C' },
    ])
    expect(out.prompt).toContain('<user>\nA\n</user>\n<assistant>\nB\n</assistant>\n<user>\nC\n</user>')
    expect(out.system).toBeTruthy()
  })
})

describe('runClaude', () => {
  it('streams text deltas and resolves with the final result', async () => {
    const child = fakeChild()
    spawn.mockReturnValue(child)
    const seen: string[] = []
    const p = runClaude({ system: 'S', prompt: 'P', timeoutMs: 1000, onText: (t) => seen.push(t) })

    child.stdout.write(delta('Hal'))
    child.stdout.write(delta('lo'))
    child.stdout.write(line({ type: 'result', is_error: false, result: 'Hallo' }))
    child.emit('close', 0)

    await expect(p).resolves.toBe('Hallo')
    expect(seen).toEqual(['Hal', 'lo'])
    expect(child.stdin.end).toHaveBeenCalledWith('P')
    const args = spawn.mock.calls[0][1] as string[]
    expect(args).toContain('--system-prompt')
    expect(args[args.indexOf('--tools') + 1]).toBe('')
  })

  it('rejects with the CLI error text when the result is an error', async () => {
    const child = fakeChild()
    spawn.mockReturnValue(child)
    const p = runClaude({ system: 'S', prompt: 'P', timeoutMs: 1000 })
    child.stdout.write(line({ type: 'result', is_error: true, result: 'Not logged in' }))
    child.emit('close', 1)
    await expect(p).rejects.toThrow('Not logged in')
  })

  it('rejects with stderr on a non-zero exit', async () => {
    const child = fakeChild()
    spawn.mockReturnValue(child)
    const p = runClaude({ system: 'S', prompt: 'P', timeoutMs: 1000 })
    child.stderr.write('boom')
    await new Promise((r) => setTimeout(r, 0))
    child.emit('close', 2)
    await expect(p).rejects.toThrow('boom')
  })

  it('kills the process and rejects with a timeout error', async () => {
    vi.useFakeTimers()
    const child = fakeChild()
    spawn.mockReturnValue(child)
    const p = runClaude({ system: 'S', prompt: 'P', timeoutMs: 50 })
    vi.advanceTimersByTime(60)
    await expect(p).rejects.toMatchObject({ timedOut: true })
    expect(child.kill).toHaveBeenCalled()
    vi.useRealTimers()
  })

  it('rejects when the CLI cannot start', async () => {
    const child = fakeChild()
    spawn.mockReturnValue(child)
    const p = runClaude({ system: 'S', prompt: 'P', timeoutMs: 1000 })
    child.emit('error', new Error('ENOENT'))
    await expect(p).rejects.toBeInstanceOf(ClaudeError)
  })
})

describe('runClaude queue', () => {
  function startThree(timeouts = [1000, 1000, 1000]) {
    const children = [fakeChild(), fakeChild(), fakeChild()]
    children.forEach((c) => spawn.mockReturnValueOnce(c))
    const runs = timeouts.map((timeoutMs) =>
      runClaude({ system: 'S', prompt: 'P', timeoutMs }).catch((e: unknown) => e),
    )
    return { children, runs }
  }

  function succeed(child: ReturnType<typeof fakeChild>) {
    child.stdout.write(line({ type: 'result', is_error: false, result: 'ok' }))
    child.emit('close', 0)
  }

  const flush = () => new Promise((r) => setTimeout(r, 0))

  it('runs two processes and starts the third after one closes', async () => {
    const { children, runs } = startThree()
    expect(spawn).toHaveBeenCalledTimes(2)

    succeed(children[0])
    await runs[0]
    await flush()
    expect(spawn).toHaveBeenCalledTimes(3)

    succeed(children[1])
    succeed(children[2])
    await expect(Promise.all(runs)).resolves.toEqual(['ok', 'ok', 'ok'])
  })

  it('starts the third process after one fails', async () => {
    const { children, runs } = startThree()
    expect(spawn).toHaveBeenCalledTimes(2)

    children[1].emit('error', new Error('ENOENT'))
    await expect(runs[1]).resolves.toBeInstanceOf(ClaudeError)
    await flush()
    expect(spawn).toHaveBeenCalledTimes(3)

    succeed(children[0])
    succeed(children[2])
    await Promise.all(runs)
  })

  it('starts the third process after a timeout, and its timeout starts when it starts', async () => {
    vi.useFakeTimers()
    try {
      const { children, runs } = startThree([30, 1000, 50])
      expect(spawn).toHaveBeenCalledTimes(2)

      await vi.advanceTimersByTimeAsync(31)
      await expect(runs[0]).resolves.toMatchObject({ timedOut: true })
      expect(spawn).toHaveBeenCalledTimes(3)

      await vi.advanceTimersByTimeAsync(40)
      expect(children[2].kill).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(20)
      await expect(runs[2]).resolves.toMatchObject({ timedOut: true })
      expect(children[2].kill).toHaveBeenCalled()

      succeed(children[1])
      await runs[1]
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('runClaude environment', () => {
  it('passes only the allowed variables to the child', async () => {
    const saved = { ...process.env }
    process.env.SECRET_TEST = 'nope'
    process.env.PATH = '/usr/bin'
    process.env.HOME = '/home/test'
    process.env.CLAUDE_CODE_OAUTH_TOKEN = 'token'
    try {
      const child = fakeChild()
      spawn.mockReturnValue(child)
      const p = runClaude({ system: 'S', prompt: 'P', timeoutMs: 1000 })
      child.stdout.write(line({ type: 'result', is_error: false, result: 'ok' }))
      child.emit('close', 0)
      await p

      const env = (spawn.mock.calls[0][2] as { env: Record<string, string> }).env
      expect(env).not.toHaveProperty('SECRET_TEST')
      expect(env).toMatchObject({ PATH: '/usr/bin', HOME: '/home/test', CLAUDE_CODE_OAUTH_TOKEN: 'token' })
    } finally {
      process.env = saved
    }
  })
})
