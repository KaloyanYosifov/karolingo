import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Agent, AgentMemory, Message, MistakeEntry, MessageWithCorrections } from '@/types'
import { chatCompletion, chatCompletionText, analyzeCorrections } from '@/services/llm'
import { useCorrections } from '@/composables/useCorrections'
import { agentPersonas } from '@/data/agentPersonas'
import { useFlashcardStore } from './flashcard'
import { useSettingsStore } from './settings'
import { mapSetSerializer, reviveMapsAndSets } from './persistSerializer'
import { apiPersist } from '@/services/api'

const SUMMARY_TRIGGER = 40
const MISTAKE_LOG_CAP = 100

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

      const correctionsEnabled = useSettingsStore().correctionsEnabled
      const userMessage: MessageWithCorrections = {
        role: 'user',
        content: userContent,
        timestamp: new Date().toISOString(),
        // 'failed' renders without the pending dot — no corrections will arrive
        correctionsStatus: correctionsEnabled ? 'pending' : 'failed',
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
      if (!correctionsEnabled) return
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
          useCorrections().addCorrections(
            { timestamp: userMessage.timestamp, content: userContent, agentId },
            payload,
          )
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
        // Fold the previous summary into the input and replace it, so the
        // summary (and with it the system prompt) stays a fixed size.
        const previous = memory.summary
          ? `Previous summary:\n${memory.summary}\n\n`
          : ''
        const newSummary = await chatCompletionText([
          {
            role: 'system',
            content: `You are summarizing a German language learning conversation for ${agent?.name ?? 'an AI teacher'}. Summarize key topics discussed, mistakes made, and progress. Keep it brief (3-5 sentences).`,
          },
          {
            role: 'user',
            content:
              previous +
              'Summarize this conversation:\n' +
              toSummarize.map((m) => `${m.role}: ${m.content}`).join('\n'),
          },
        ])

        if (newSummary) {
          memory.summary = newSummary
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
      if (memory.mistakeLog.length > MISTAKE_LOG_CAP) {
        memory.mistakeLog.splice(0, memory.mistakeLog.length - MISTAKE_LOG_CAP)
      }
      useFlashcardStore().autoGenerateFromMistake(entry)
      apiPersist('/api/mistakes', { ...entry, agentName: agents.value.get(agentId)?.name })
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
      afterHydrate: (ctx) => reviveMapsAndSets(ctx.store, { maps: ['agents', 'agentMemories'] }),
    },
  },
)
