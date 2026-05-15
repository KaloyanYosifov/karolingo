import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Agent, AgentMemory, Message, MistakeEntry, MessageWithCorrections } from '@/types'
import { chatCompletion, analyzeCorrections } from '@/services/llm'
import { useCorrections } from '@/composables/useCorrections'
import { agentPersonas } from '@/data/agentPersonas'
import { useFlashcardStore } from './flashcard'
import { useSettingsStore } from './settings'
import { mapSetSerializer } from './persistSerializer'
import { apiPost } from '@/services/api'

const MAX_HISTORY = 40
const SUMMARY_TRIGGER = 40

export const useChatStore = defineStore(
  'chat',
  () => {
    const agents = ref<Map<string, Agent>>(new Map())
    const agentMemories = ref<Map<string, AgentMemory>>(new Map())
    const activeAgentId = ref<string>('herr-streng')

    function initDefaultAgents() {
      for (const [id, data] of Object.entries(agentPersonas)) {
        if (!agents.value.has(id)) {
          agents.value.set(id, {
            id,
            name: data.name,
            persona: data.persona,
            avatar: data.avatar,
            isDefault: data.isDefault,
            createdAt: new Date().toISOString(),
          })
          agentMemories.value.set(id, {
            agentId: id,
            conversationHistory: [],
            summary: '',
            mistakeLog: [],
            totalMessages: 0,
          })
        } else {
          // Always sync persona for default agents so code changes take effect immediately
          const existing = agents.value.get(id)!
          existing.persona = data.persona
          existing.name = data.name
          existing.avatar = data.avatar
        }
      }
    }

    initDefaultAgents()

    function createAgent(params: { name: string; persona: string; avatar?: string }): Agent {
      const id = `agent-${Date.now()}`
      const agent: Agent = {
        id,
        name: params.name,
        persona: params.persona,
        avatar: params.avatar,
        isDefault: false,
        createdAt: new Date().toISOString(),
      }
      agents.value.set(id, agent)
      agentMemories.value.set(id, {
        agentId: id,
        conversationHistory: [],
        summary: '',
        mistakeLog: [],
        totalMessages: 0,
      })
      return agent
    }

    function deleteAgent(agentId: string) {
      const agent = agents.value.get(agentId)
      if (!agent || agent.isDefault) return
      agents.value.delete(agentId)
      agentMemories.value.delete(agentId)
    }

    function switchAgent(agentId: string) {
      if (agents.value.has(agentId)) {
        activeAgentId.value = agentId
      }
    }

    async function sendMessage(
      agentId: string,
      userContent: string,
      onToken: (token: string) => void,
    ) {
      const agent = agents.value.get(agentId)
      const memory = agentMemories.value.get(agentId)
      if (!agent || !memory) return

      const userMessage: MessageWithCorrections = {
        role: 'user',
        content: userContent,
        timestamp: new Date().toISOString(),
        correctionsStatus: 'pending',
      }
      memory.conversationHistory.push(userMessage)
      const userMsgIndex = memory.conversationHistory.length - 1
      memory.totalMessages++

      const systemContent = buildSystemPrompt(agent, memory)
      const chatMessages = [
        { role: 'system' as const, content: systemContent },
        ...memory.conversationHistory.slice(-20).map((m) => ({
          role: m.role as 'user' | 'assistant' | 'system',
          content: m.content,
        })),
      ]

      // Stream the reply first — local LLMs typically can't handle concurrent requests,
      // so running corrections in parallel causes the corrections call to fail silently.
      let replyContent = ''
      try {
        for await (const token of chatCompletion(chatMessages, { stream: true })) {
          replyContent += token
          onToken(token)
        }
      } catch {
        onToken('[AI unavailable — please check your local LLM connection]')
      }

      if (replyContent) {
        const assistantMessage: Message = {
          role: 'assistant',
          content: replyContent,
          timestamp: new Date().toISOString(),
        }
        memory.conversationHistory.push(assistantMessage)
        memory.totalMessages++
      }

      if (memory.conversationHistory.length >= SUMMARY_TRIGGER) {
        void summarizeHistory(agentId)
      }

      // Run corrections in the background so sendMessage returns immediately after
      // streaming — the input is re-enabled without waiting for the corrections call.
      // The pending dot in ChatMessage is visible while corrections are in-flight.
      if (!useSettingsStore().correctionsEnabled) {
        const mem0 = agentMemories.value.get(agentId)
        const msg0 = mem0?.conversationHistory[userMsgIndex] as MessageWithCorrections | undefined
        if (msg0) mem0!.conversationHistory.splice(userMsgIndex, 1, { ...msg0, correctionsStatus: 'failed' })
        return
      }
      void (async () => {
        const payload = await analyzeCorrections(userContent)
        const mem = agentMemories.value.get(agentId)
        if (!mem) return
        const currentMsg = mem.conversationHistory[userMsgIndex] as MessageWithCorrections | undefined
        if (!currentMsg) return
        const updated: MessageWithCorrections = payload
          ? { ...currentMsg, corrections: payload, correctionsStatus: 'resolved' }
          : { ...currentMsg, correctionsStatus: 'failed' }
        mem.conversationHistory.splice(userMsgIndex, 1, updated)
        if (payload) {
          useCorrections().addCorrections(userMessage.timestamp, payload)
          for (const error of payload.errors) {
            addMistake(agentId, {
              mistake: error.original,
              correction: error.corrected,
              rule: error.explanation,
              category: error.category,
            })
          }
        }
      })()
    }

    function insertCorrectedMessage(agentId: string, correctedContent: string) {
      const memory = agentMemories.value.get(agentId)
      if (!memory) return
      const correctedMessage: MessageWithCorrections = {
        role: 'user',
        content: `[Corrected] ${correctedContent}`,
        timestamp: new Date().toISOString(),
        correctionsStatus: 'resolved',
        corrections: { errors: [], hasErrors: false, overallFeedback: 'Corrected form applied.' },
      }
      memory.conversationHistory.push(correctedMessage)
      memory.totalMessages++
    }

    function buildSystemPrompt(agent: Agent, memory: AgentMemory): string {
      let prompt = agent.persona

      if (memory.summary) {
        prompt += `\n\nPrevious conversation summary:\n${memory.summary}`
      }

      return prompt
    }

    async function summarizeHistory(agentId: string) {
      const memory = agentMemories.value.get(agentId)
      if (!memory || memory.conversationHistory.length < SUMMARY_TRIGGER) return

      const toSummarize = memory.conversationHistory.slice(0, 20)
      const agent = agents.value.get(agentId)

      try {
        const summaryTokens: string[] = []
        for await (const token of chatCompletion(
          [
            {
              role: 'system',
              content: `You are summarizing a German language learning conversation for ${agent?.name ?? 'an AI teacher'}. Summarize key topics discussed, mistakes made, and progress. Keep it brief (3-5 sentences).`,
            },
            {
              role: 'user',
              content:
                'Summarize this conversation:\n' +
                toSummarize.map((m) => `${m.role}: ${m.content}`).join('\n'),
            },
          ],
          { stream: false },
        )) {
          summaryTokens.push(token)
        }

        const newSummary = summaryTokens.join('')
        if (newSummary) {
          memory.summary = (memory.summary ? memory.summary + '\n\n' : '') + newSummary
          memory.conversationHistory = memory.conversationHistory.slice(20)
        }
      } catch {
        // summarization is best-effort
      }
    }

    function addMistake(
      agentId: string,
      mistake: Omit<MistakeEntry, 'id' | 'timestamp' | 'reviewedCount' | 'agentId'>,
    ) {
      const memory = agentMemories.value.get(agentId)
      if (!memory) return

      const entry: MistakeEntry = {
        id: `m-${Date.now()}`,
        agentId,
        timestamp: new Date().toISOString(),
        reviewedCount: 0,
        ...mistake,
      }
      memory.mistakeLog.push(entry)
      useFlashcardStore().autoGenerateFromMistake(entry)
      void apiPost('/api/mistakes', entry).catch(() => {})
    }

    function getAgentMistakes(agentId: string): MistakeEntry[] {
      return agentMemories.value.get(agentId)?.mistakeLog ?? []
    }

    function clearAgentMemory(agentId: string) {
      const memory = agentMemories.value.get(agentId)
      if (!memory) return
      memory.conversationHistory = []
      memory.summary = ''
      memory.mistakeLog = []
      memory.totalMessages = 0
    }

    return {
      agents,
      agentMemories,
      activeAgentId,
      createAgent,
      deleteAgent,
      switchAgent,
      sendMessage,
      insertCorrectedMessage,
      addMistake,
      getAgentMistakes,
      clearAgentMemory,
    }
  },
  {
    persist: {
      serializer: mapSetSerializer,
      afterHydrate: (ctx) => {
        if (!(ctx.store.agents instanceof Map)) {
          ctx.store.agents = new Map(Object.entries(ctx.store.agents ?? {}))
        }
        if (!(ctx.store.agentMemories instanceof Map)) {
          ctx.store.agentMemories = new Map(Object.entries(ctx.store.agentMemories ?? {}))
        }
      },
    },
  },
)
