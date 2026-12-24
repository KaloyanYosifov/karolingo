import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { CLAUDE_BIN, LLM_EFFORT, LLM_MODEL } from '../config'

export interface ChatMessage {
  role: string
  content: string
}

export class ClaudeError extends Error {
  constructor(
    message: string,
    readonly timedOut = false,
  ) {
    super(message)
    this.name = 'ClaudeError'
  }
}

const DEFAULT_SYSTEM = 'You are a helpful assistant.'
const EMPTY_THINK = /^<think>\s*<\/think>\s*$/

/**
 * Turns an OpenAI-style message list into a system prompt and one user prompt
 * for `claude -p`. Earlier turns go into a transcript, because print mode takes
 * a single prompt.
 */
export function toPrompt(messages: ChatMessage[]): { system: string; prompt: string } {
  const system = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')
  const turns = messages.filter(
    (m) => m.role !== 'system' && !(m.role === 'assistant' && EMPTY_THINK.test(m.content)),
  )

  const only = turns[0]
  if (turns.length === 1 && only?.role === 'user') {
    return { system: system || DEFAULT_SYSTEM, prompt: only.content }
  }

  const transcript = turns
    .map((m) => `<${m.role}>\n${m.content}\n</${m.role}>`)
    .join('\n')
  const prompt = `<conversation>\n${transcript}\n</conversation>\n\nWrite the assistant's next reply in this conversation. Output only the reply text, without tags.`
  return { system: system || DEFAULT_SYSTEM, prompt }
}

interface CliEvent {
  type?: string
  subtype?: string
  is_error?: boolean
  result?: unknown
  event?: { type?: string; delta?: { type?: string; text?: string } }
}

const MAX_ACTIVE = 2
const CHILD_ENV_KEYS = [
  'PATH', 'HOME', 'USER', 'LOGNAME', 'SHELL', 'TMPDIR', 'LANG',
  'CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_OAUTH_TOKEN', 'ANTHROPIC_API_KEY', 'DISABLE_AUTOUPDATER',
]

let active = 0
const waiting: Array<() => void> = []

function release() {
  active--
  waiting.shift()?.()
}

function childEnv(): Record<string, string> {
  const env: Record<string, string> = {}
  for (const key of CHILD_ENV_KEYS) {
    const value = process.env[key]
    if (value !== undefined) env[key] = value
  }
  return env
}

interface RunOptions {
  system: string
  prompt: string
  timeoutMs: number
  onText?: (text: string) => void
}

/**
 * Runs one headless Claude Code turn with no tools, MCP servers, plugins or
 * hooks. Auth comes from CLAUDE_CODE_OAUTH_TOKEN (`claude setup-token`),
 * ANTHROPIC_API_KEY, or the local Claude Code login. Resolves with the full text.
 * At most two processes run at a time; other requests wait in order.
 */
export function runClaude({ system, prompt, timeoutMs, onText }: RunOptions): Promise<string> {
  const args = [
    '-p',
    '--output-format', 'stream-json',
    '--verbose',
    '--include-partial-messages',
    '--setting-sources', '',
    '--strict-mcp-config',
    '--tools', '',
    '--no-session-persistence',
    '--model', LLM_MODEL,
    '--effort', LLM_EFFORT,
    '--system-prompt', system,
  ]

  return new Promise((resolve, reject) => {
    const start = () => {
      active++
      runProcess(args, prompt, timeoutMs, onText).then(resolve, reject).finally(release)
    }
    if (active < MAX_ACTIVE) start()
    else waiting.push(start)
  })
}

function runProcess(
  args: string[],
  prompt: string,
  timeoutMs: number,
  onText?: (text: string) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(CLAUDE_BIN, args, { cwd: tmpdir(), env: childEnv() })
    let settled = false
    let stdoutBuf = ''
    let stderr = ''
    let streamed = ''
    let finalText: string | null = null
    let errorText: string | null = null

    const finish = (err: ClaudeError | null) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (err) reject(err)
      else resolve(finalText ?? streamed)
    }

    const timer = setTimeout(() => {
      child.kill('SIGTERM')
      finish(new ClaudeError('Claude timed out', true))
    }, timeoutMs)

    const handleLine = (line: string) => {
      if (!line.trim()) return
      let event: CliEvent
      try {
        event = JSON.parse(line)
      } catch {
        return
      }
      if (event.type === 'stream_event') {
        const delta = event.event?.delta
        if (event.event?.type === 'content_block_delta' && delta?.type === 'text_delta' && delta.text) {
          streamed += delta.text
          onText?.(delta.text)
        }
      } else if (event.type === 'result') {
        if (event.is_error) errorText = String(event.result ?? event.subtype ?? 'Claude error')
        else if (typeof event.result === 'string') finalText = event.result
      }
    }

    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk: string) => {
      stdoutBuf += chunk
      const lines = stdoutBuf.split('\n')
      stdoutBuf = lines.pop() ?? ''
      lines.forEach(handleLine)
    })
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk
    })

    child.on('error', (err) => {
      finish(new ClaudeError(`Could not start Claude CLI (${CLAUDE_BIN}): ${err.message}`))
    })
    child.on('close', (code) => {
      handleLine(stdoutBuf)
      if (errorText) return finish(new ClaudeError(errorText))
      if (code !== 0) return finish(new ClaudeError(stderr.trim() || `Claude CLI exited with code ${code}`))
      finish(null)
    })

    child.stdin.end(prompt)
  })
}
