'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  Bot, Check, ChevronDown, Copy, FileText, Mic, Paperclip, Send,
  Sparkles, StopCircle, ThumbsDown, ThumbsUp, User, Volume2, VolumeX, X
} from 'lucide-react'
import { isImageFile, isTextLikeFile } from '@/lib/fileTypes'
import { DEFAULT_MODEL_ID, WORKING_MODELS } from '@/lib/models'
import { getSessionUser } from '@/lib/session'
import { getCsrfToken } from '@/lib/apiClient'
import { useUiLang } from '@/lib/uiLang'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
  image?: string
  fileName?: string
}

interface FullScreenChatProps {
  onToggleSidebar?: () => void
  onNewChat?: () => void
  sessionId?: string
  initialMessages?: ChatMessage[]
  onMessagesChange?: (messages: ChatMessage[]) => void
  isLoggedIn?: boolean
  canChat?: boolean
  onLoginRequired?: () => void
  onLoginClick?: () => void
  onSignupClick?: () => void
  onSettingsClick?: () => void
  onGuestMessageSent?: () => void
  userName?: string | null
  userEmail?: string | null
}

interface AttachedFile {
  file: File
  preview?: string
  base64?: string
  mime?: string
  fileText?: string
  fileData?: string
}

async function compressImage(file: File): Promise<{ preview: string; base64: string; mime: string }> {
  const bitmap = await createImageBitmap(file)
  const max = 1280
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    bitmap.close()
    throw new Error('Canvas unavailable')
  }
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
  const base64 = dataUrl.split(',')[1] || ''
  if (!base64) throw new Error('Could not encode image')
  return { preview: dataUrl, base64, mime: 'image/jpeg' }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

const SUGGESTIONS = [
  { title: 'Explain a concept', prompt: 'Explain how large language models work in simple terms.' },
  { title: 'Help me write', prompt: 'Help me write a professional email to follow up after an interview.' },
  { title: 'Code assistance', prompt: 'Write a Python function that parses a CSV and returns a summary.' },
  { title: 'Plan a project', prompt: 'Help me plan a 2-week launch for a new AI chatbot product.' },
]

export default function FullScreenChat({
  isLoggedIn = false,
  canChat = true,
  onLoginClick,
  onLoginRequired,
  onGuestMessageSent,
  userEmail,
  initialMessages = [],
  onMessagesChange,
}: FullScreenChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => initialMessages)
  const [inputValue, setInputValue] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [attached, setAttached] = useState<AttachedFile | null>(null)
  const [listening, setListening] = useState(false)
  const [voiceProvider, setVoiceProvider] = useState<'elevenlabs' | 'browser'>('browser')
  const [voiceOptions, setVoiceOptions] = useState<Array<{ id: string; name: string }>>([])
  const [selectedVoice, setSelectedVoice] = useState('alloy')
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const [modelId, setModelId] = useState(DEFAULT_MODEL_ID)
  const [showModels, setShowModels] = useState(false)
  const [statusNote, setStatusNote] = useState('')
  const [dailyLimit, setDailyLimit] = useState(false)
  const { t } = useUiLang()

  useEffect(() => {
    setDailyLimit(false)
  }, [userEmail, isLoggedIn])

  useEffect(() => {
    if (!isLoggedIn) {
      setVoiceProvider('browser')
      setVoiceOptions([])
      return
    }
    let cancelled = false
    fetch('/api/tools/voice-chat', { credentials: 'include', cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Voice setup unavailable')
        if (cancelled) return
        const voices = Array.isArray(data.voices) ? data.voices
          .filter((voice: any) => typeof voice?.id === 'string' && typeof voice?.name === 'string')
          .slice(0, 100)
          .map((voice: any) => ({ id: voice.id, name: voice.name })) : []
        setVoiceOptions(voices)
        setVoiceProvider(data.provider === 'elevenlabs' && voices.length ? 'elevenlabs' : 'browser')
        setSelectedVoice((current) => voices.some((voice: { id: string }) => voice.id === current)
          ? current : (voices[0]?.id || 'alloy'))
      })
      .catch(() => {
        if (!cancelled) setVoiceProvider('browser')
      })
    return () => { cancelled = true }
  }, [isLoggedIn])

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const modelMenuRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<any>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const speakGenerationRef = useRef(0)
  const baseInputRef = useRef('')

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

  useEffect(() => {
    onMessagesChange?.(messages)
  }, [messages, onMessagesChange])

  useEffect(() => {
    return () => {
      try { recognitionRef.current?.stop() } catch { /* ignore */ }
      try { if (recorderRef.current?.state === 'recording') recorderRef.current.stop() } catch { /* ignore */ }
      audioRef.current?.pause()
      window.speechSynthesis?.cancel()
      const objectUrl = audioRef.current?.dataset.objectUrl
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [])

  const resizeInput = () => {
    const el = inputRef.current
    if (!el) return
    el.style.height = '40px'
  }

  useEffect(() => {
    if (!showModels) return
    const onPointer = (event: MouseEvent) => {
      if (!modelMenuRef.current?.contains(event.target as Node)) {
        setShowModels(false)
      }
    }
    document.addEventListener('mousedown', onPointer)
    return () => document.removeEventListener('mousedown', onPointer)
  }, [showModels])

  const showNote = (text: string) => {
    setStatusNote(text)
    setTimeout(() => setStatusNote(''), 3500)
  }

  const handleAttachClick = () => {
    if (!canChat) {
      onLoginRequired?.()
      onLoginClick?.()
      return
    }
    if (dailyLimit && isLoggedIn) return
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (file.size > 3.5 * 1024 * 1024) {
      showNote('File must be under 3.5MB')
      return
    }

    if (isImageFile(file.name, file.type)) {
      try {
        const compressed = await compressImage(file)
        setAttached({ file, ...compressed })
        showNote('Image attached — send to analyze')
      } catch {
        try {
          const dataUrl = await readFileAsDataUrl(file)
          const base64 = dataUrl.split(',')[1] || ''
          setAttached({ file, preview: dataUrl, base64, mime: file.type || 'image/jpeg' })
        } catch {
          showNote('Could not read that image')
        }
      }
      return
    }

    try {
      if (isTextLikeFile(file.name, file.type)) {
        const text = await file.text()
        if (!text.trim()) {
          showNote('File is empty')
          return
        }
        setAttached({ file, fileText: text.slice(0, 20000), mime: file.type || 'text/plain' })
        showNote('File attached — send to analyze')
        return
      }

      const dataUrl = await readFileAsDataUrl(file)
      const fileData = dataUrl.split(',')[1] || ''
      if (!fileData) {
        showNote('Could not read that file')
        return
      }
      if (fileData.length > 6_000_000) {
        showNote('File is too large to analyze (max ~4MB)')
        return
      }
      setAttached({ file, fileData, mime: file.type || 'application/octet-stream' })
      showNote('File attached — send to analyze')
    } catch {
      showNote('Could not read that file')
    }
  }

  const postVoiceRequest = async (body: BodyInit, contentType?: string) => {
    const send = async (forceToken = false) => {
      const token = await getCsrfToken(forceToken)
      const headers = new Headers({ 'x-csrf-token': token })
      if (contentType) headers.set('Content-Type', contentType)
      return fetch('/api/tools/voice-chat', {
        method: 'POST', headers, body, credentials: 'include', cache: 'no-store',
      })
    }
    let response = await send()
    if (response.status === 403) {
      const error = await response.clone().json().catch(() => null)
      if (error?.code === 'csrf_missing' || /csrf/i.test(String(error?.error || ''))) response = await send(true)
    }
    return response
  }

  const toggleVoice = async () => {
    if (!canChat) {
      onLoginRequired?.()
      onLoginClick?.()
      return
    }
    if (dailyLimit && isLoggedIn) return

    if (listening) {
      try { recognitionRef.current?.stop() } catch { /* ignore */ }
      try { if (recorderRef.current?.state === 'recording') recorderRef.current.stop() } catch { /* ignore */ }
      setListening(false)
      return
    }

    // Authenticated accounts use ElevenLabs Scribe; guests or deployments without a key use browser recognition.
    if (voiceProvider === 'elevenlabs') {
      try {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
          showNote('Audio recording needs a recent Chrome, Edge or Safari browser.')
          return
        }
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        const recorder = new MediaRecorder(stream)
        recorderRef.current = recorder
        const chunks: Blob[] = []
        recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data) }
        recorder.onstop = async () => {
          try {
            const audio = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' })
            if (audio.size > 4 * 1024 * 1024) {
              showNote('Recording 4 MB se badi hai. Chhota voice message record karein.')
              return
            }
            const form = new FormData()
            form.append('action', 'stt')
            form.append('audio', audio, 'recording.webm')
            setStatusNote('ElevenLabs voice ko text me badal raha hai…')
            const response = await postVoiceRequest(form)
            const data = await response.json().catch(() => ({}))
            if (!response.ok) throw new Error(data.error || 'Voice transcription failed')
            if (data.text) {
              setInputValue((previous) => `${previous.trim()}${previous.trim() ? ' ' : ''}${String(data.text).trim()}`)
              requestAnimationFrame(resizeInput)
              showNote('Voice transcript input me add ho gaya')
            } else {
              showNote('Koi speech detect nahi hui. Dobara try karein.')
            }
          } catch (error) {
            showNote(error instanceof Error ? error.message : 'Voice transcription failed')
          } finally {
            stream.getTracks().forEach((track) => track.stop())
            setListening(false)
          }
        }
        recorder.start()
        setListening(true)
        setStatusNote('Recording… mic dobara tap karke transcription chalayen')
      } catch (error) {
        console.error('Microphone access error:', error)
        showNote('Microphone permission allow karein, phir dobara try karein.')
      }
      return
    }

    const SpeechAPI = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechAPI) {
      showNote('Voice input needs Chrome, Edge or Safari')
      return
    }

    try {
      const rec = new SpeechAPI()
      rec.continuous = true
      rec.interimResults = true
      rec.lang = navigator.language || 'en-IN'
      baseInputRef.current = inputValue
      rec.onresult = (event: any) => {
        let text = ''
        for (let i = 0; i < event.results.length; i++) text += event.results[i][0].transcript
        const prefix = baseInputRef.current.trim() ? `${baseInputRef.current.trim()} ` : ''
        setInputValue(prefix + text.trim())
        requestAnimationFrame(resizeInput)
      }
      rec.onerror = (event: any) => {
        if (event.error === 'not-allowed') showNote('Microphone permission denied. Allow mic in the browser.')
        else if (event.error === 'no-speech') showNote('No speech heard. Try again.')
        else if (event.error !== 'aborted') showNote('Voice input failed. Try again.')
        setListening(false)
      }
      rec.onend = () => setListening(false)
      recognitionRef.current = rec
      rec.start()
      setListening(true)
      setStatusNote('Listening… tap mic to stop')
    } catch {
      showNote('Could not start microphone')
    }
  }

  const handleSend = async (preset?: string) => {
    const trimmed = (preset ?? inputValue).trim()
    if (isTyping) return
    if (!canChat) {
      onLoginRequired?.()
      return
    }
    if (dailyLimit && isLoggedIn) return
    if (!trimmed && !attached) return

    if (listening) {
      try { recognitionRef.current?.stop() } catch { /* ignore */ }
      setListening(false)
    }

    const content = trimmed || `Please analyze this file: ${attached?.file.name}`
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content,
      timestamp: new Date(),
      image: attached?.preview,
      fileName: attached && !attached.preview ? attached.file.name : undefined,
    }

    const history = messages.slice(-12).map((item) => ({
      role: item.role,
      content: item.content.slice(0, 4000),
    }))
    const payload: Record<string, unknown> = { message: content, model: modelId, history }
    try {
      payload.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
      payload.locale = navigator.language
    } catch {
      /* keep server UTC fallback */
    }
    const email = (userEmail || (isLoggedIn ? getSessionUser()?.email : '') || '').trim()
    if (email) payload.userEmail = email
    if (attached?.base64) {
      payload.imageData = attached.base64
      payload.imageMimeType = attached.mime || attached.file.type || 'image/jpeg'
    } else if (attached?.fileText) {
      payload.fileName = attached.file.name
      payload.fileType = attached.mime || attached.file.type || 'text/plain'
      payload.fileText = attached.fileText
    } else if (attached?.fileData) {
      payload.fileName = attached.file.name
      payload.fileType = attached.mime || attached.file.type || 'application/octet-stream'
      payload.fileData = attached.fileData
    }

    setMessages((prev) => [...prev, userMessage])
    setInputValue('')
    setAttached(null)
    setStatusNote('')
    setIsTyping(true)

    try {
      const csrfToken = await getCsrfToken()
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      })

      let reply = 'The AI is busy right now. Please send again in a few seconds.'
      const data = await res.json().catch(() => null)
      if (data?.dailyLimit && isLoggedIn) {
        setDailyLimit(true)
      }
      reply =
        (typeof data?.response === 'string' && data.response.trim()) ||
        (typeof data?.content === 'string' && data.content.trim()) ||
        (typeof data?.message === 'string' && data.message.trim()) ||
        reply

      setMessages((prev) => [
        ...prev,
        { id: (Date.now() + 1).toString(), role: 'assistant', content: reply, timestamp: new Date() },
      ])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: 'The AI is busy right now. Please send again in a few seconds.',
          timestamp: new Date(),
        },
      ])
    } finally {
      setIsTyping(false)
      if (!isLoggedIn) onGuestMessageSent?.()
    }
  }

  const handleSpeak = async (content: string, id: string) => {
    if (speakingId === id) {
      speakGenerationRef.current += 1
      audioRef.current?.pause()
      const objectUrl = audioRef.current?.dataset.objectUrl
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      audioRef.current = null
      window.speechSynthesis?.cancel()
      setSpeakingId(null)
      return
    }

    const generation = ++speakGenerationRef.current
    audioRef.current?.pause()
    const previousUrl = audioRef.current?.dataset.objectUrl
    if (previousUrl) URL.revokeObjectURL(previousUrl)
    audioRef.current = null
    window.speechSynthesis?.cancel()
    setSpeakingId(id)
    // Clean common markdown syntax; leave the actual answer words intact.
    const spokenText = content
      .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[#*_>`~]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()

    if (voiceProvider !== 'elevenlabs') {
      if (!('speechSynthesis' in window)) {
        showNote('Text-to-speech is not supported in this browser.')
        setSpeakingId(null)
        return
      }
      const utterance = new SpeechSynthesisUtterance(spokenText)
      utterance.voice = speechSynthesis.getVoices().find((voice) => voice.name.toLowerCase().includes(selectedVoice)) || null
      utterance.onend = () => { if (speakGenerationRef.current === generation) setSpeakingId(null) }
      utterance.onerror = () => {
        if (speakGenerationRef.current === generation) {
          setSpeakingId(null)
          showNote('Browser speech playback failed.')
        }
      }
      speechSynthesis.speak(utterance)
      return
    }

    try {
      const response = await postVoiceRequest(JSON.stringify({ action: 'tts', text: spokenText, voice: selectedVoice }), 'application/json')
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error || 'ElevenLabs speech generation failed')
      }
      const url = URL.createObjectURL(await response.blob())
      if (speakGenerationRef.current !== generation) {
        URL.revokeObjectURL(url)
        return
      }
      const audio = new Audio(url)
      audio.dataset.objectUrl = url
      audioRef.current = audio
      audio.onended = () => {
        URL.revokeObjectURL(url)
        if (audioRef.current === audio) audioRef.current = null
        if (speakGenerationRef.current === generation) setSpeakingId(null)
      }
      audio.onerror = () => {
        URL.revokeObjectURL(url)
        if (audioRef.current === audio) audioRef.current = null
        if (speakGenerationRef.current === generation) {
          setSpeakingId(null)
          showNote('Audio playback failed.')
        }
      }
      await audio.play()
    } catch (error) {
      if (speakGenerationRef.current === generation) {
        setSpeakingId(null)
        showNote(error instanceof Error ? error.message : 'ElevenLabs speech failed')
      }
    }
  }

  const handleCopy = async (content: string, id: string) => {
    try {
      await navigator.clipboard.writeText(content)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 1800)
    } catch { /* ignore */ }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const hasMessages = messages.length > 0
  const limitLocked = dailyLimit && isLoggedIn
  const canSend = canChat && !limitLocked && !isTyping && (!!inputValue.trim() || !!attached)

  const activeModel = WORKING_MODELS.find((m) => m.id === modelId)

  return (
    <div className="chat-stage">
      <div className="chat-hero">
        {!hasMessages ? (
          <div className="chat-col">
            <div className="chat-icon liquid-glass mb-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl sm:mb-5 sm:h-14 sm:w-14">
              <Sparkles className="h-5 w-5 text-amber-100 sm:h-7 sm:w-7" />
            </div>
            <h1 className="text-center font-display text-[clamp(1.6rem,4vh,2.75rem)] font-bold tracking-tight text-white">
              NEXUS <span className="gradient-text-nexus">AI</span>
            </h1>
            <p className="chat-sub mt-2 max-w-xl text-center text-[13px] text-slate-300 sm:text-sm">
              {t.askAnything}
            </p>
            <div className="chat-hero-grid">
              {SUGGESTIONS.map((item) => (
                <button
                  key={item.title}
                  onClick={() => handleSend(item.prompt)}
                  disabled={!canChat || limitLocked}
                  className="liquid-glass chat-hero-card disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <p className="text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-slate-300 sm:text-[13px]">{item.prompt}</p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="chat-thread">
            <div className="chat-thread-inner mx-auto w-full max-w-[720px] space-y-6 px-3 py-4 sm:space-y-8 sm:px-4 sm:py-6">
              {messages.map((message) => (
                <MessageBubble
                  key={message.id}
                  message={message}
                  copied={copiedId === message.id}
                  onCopy={() => handleCopy(message.content, message.id)}
                  onSpeak={() => handleSpeak(message.content, message.id)}
                  speaking={speakingId === message.id}
                  onRecommend={handleSend}
                  recommendDisabled={!canChat || limitLocked || isTyping}
                />
              ))}
              {isTyping && <TypingIndicator />}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}
      </div>

      <div className="nexus-composer">
        <div className="chat-composer-inner">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            onChange={handleFileChange}
          />

          {!isLoggedIn && (
            <p className="chat-sub mb-1.5 text-center text-[11px] text-slate-400 sm:text-xs">
              <button type="button" onClick={onLoginClick} className="chat-text-link">
                Sign in
              </button>
              {' '}to save chat history
            </p>
          )}

          {limitLocked && (
            <div className="liquid-panel mb-2 rounded-2xl px-3 py-2.5 text-center">
              <p className="text-sm font-medium text-amber-100">Today&apos;s NEXUS AI limit is full.</p>
              <p className="mt-0.5 text-xs text-amber-200/80">It will take 1 day to reset. Please come back tomorrow to chat.</p>
            </div>
          )}

          {statusNote && (
            <p className="mb-2 text-center text-xs text-amber-200">{statusNote}</p>
          )}

          {attached && (
            <div className="liquid-panel mb-2 flex items-center gap-2 rounded-2xl px-3 py-2">
              {attached.preview ? (
                <img src={attached.preview} alt="" className="h-10 w-10 rounded-lg object-cover" />
              ) : (
                <FileText className="h-5 w-5 text-amber-300" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-white">{attached.file.name}</p>
                <p className="text-[11px] text-slate-400">{Math.max(1, Math.round(attached.file.size / 1024))} KB</p>
              </div>
              <button
                onClick={() => setAttached(null)}
                className="rounded-lg p-2 text-slate-400 hover:text-white"
                aria-label="Remove file"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="relative" ref={modelMenuRef}>
            <div
              className="chat-pill"
              onPointerDown={(e) => {
                const el = inputRef.current
                if (!el || el.disabled) return
                if ((e.target as HTMLElement).closest('button')) return
                el.focus()
              }}
            >
              <button
                type="button"
                onClick={handleAttachClick}
                disabled={!canChat || limitLocked || isTyping}
                className="chat-pill-btn disabled:opacity-40"
                aria-label="Attach any file"
                title="Attach any file"
              >
                <Paperclip className="h-5 w-5" />
              </button>
              <input
                ref={inputRef}
                type="text"
                inputMode="text"
                enterKeyHint="send"
                autoComplete="off"
                autoCorrect="on"
                autoCapitalize="sentences"
                spellCheck
                name="nexus-message"
                value={inputValue}
                onChange={(e) => {
                  setInputValue(e.target.value)
                }}
                onKeyDown={handleKeyDown}
                placeholder={
                  !canChat
                    ? t.signInContinue
                    : limitLocked
                      ? t.limitFull
                      : t.placeholder
                }
                disabled={!canChat || limitLocked}
                className="chat-pill-input placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setShowModels((open) => !open)}
                className="chat-pill-model"
                aria-label="Choose model"
                title={activeModel?.name || 'Choose model'}
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span className="chat-model-name truncate text-[12px] font-medium">
                  {activeModel?.name || 'Model'}
                </span>
                <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition ${showModels ? 'rotate-180' : ''}`} />
              </button>
              <button
                type="button"
                onClick={toggleVoice}
                disabled={!canChat || limitLocked || isTyping}
                className={`chat-pill-btn disabled:opacity-40 ${
                  listening ? 'text-red-400' : ''
                }`}
                aria-label={listening ? 'Stop listening' : 'Speak to type'}
                title={listening ? 'Stop listening' : 'Speak to type'}
              >
                {listening ? <StopCircle className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>
              <button
                type="button"
                onClick={() => handleSend()}
                disabled={!canSend}
                className="chat-pill-send disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Send message"
              >
                {isTyping ? <StopCircle className="h-4 w-4" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
            {showModels && (
              <div className="chat-model-menu">
                {WORKING_MODELS.map((model) => {
                  const active = modelId === model.id
                  return (
                    <button
                      key={model.id}
                      type="button"
                      onClick={() => {
                        setModelId(model.id)
                        setShowModels(false)
                      }}
                      className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs ${
                        active ? 'text-amber-100' : 'text-slate-200 hover:bg-white/5'
                      }`}
                    >
                      <span className="truncate font-medium">{model.name}</span>
                      {active && <Check className="h-3.5 w-3.5 shrink-0 text-amber-200" />}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
          {voiceOptions.length > 1 && (
            <div className="mt-2 flex justify-end">
              <label className="flex items-center gap-2 text-[11px] text-slate-400">
                {voiceProvider === 'elevenlabs' ? 'ElevenLabs voice' : 'Browser voice'}
                <select
                  value={selectedVoice}
                  onChange={(event) => setSelectedVoice(event.target.value)}
                  className="max-w-[170px] rounded-lg border border-white/10 bg-slate-950/80 px-2 py-1.5 text-xs text-white outline-none focus:border-amber-300/50"
                  aria-label="Choose speech voice"
                >
                  {voiceOptions.map((voice) => <option key={voice.id} value={voice.id}>{voice.name}</option>)}
                </select>
              </label>
            </div>
          )}
          <p className="chat-disclaimer">
            <Link href="/accuracy">{t.disclaimer}</Link>
          </p>
        </div>
      </div>
    </div>
  )
}

function MessageActions({
  copied,
  onCopy,
  onSpeak,
  speaking = false,
  align = 'start',
}: {
  copied: boolean
  onCopy: () => void
  onSpeak?: () => void
  speaking?: boolean
  align?: 'start' | 'end'
}) {
  return (
    <div className={`mt-3 flex items-center gap-1 ${align === 'end' ? 'justify-end' : 'justify-start'}`}>
      <button
        type="button"
        onClick={onCopy}
        className="liquid-glass inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold text-white"
        aria-label={copied ? 'Copied' : 'Copy answer'}
      >
        {copied ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
      {align === 'start' && (
        <>
          <button
            type="button"
            onClick={onSpeak}
            className={`composer-tool rounded-full p-2.5 ${speaking ? 'text-amber-200' : 'text-slate-400 hover:text-white'}`}
            aria-label={speaking ? 'Stop reading answer' : 'Read answer aloud'}
            title={speaking ? 'Stop reading' : 'Read aloud'}
          >
            {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button type="button" className="composer-tool rounded-full p-2.5 text-slate-400 hover:text-white" aria-label="Like">
            <ThumbsUp className="h-4 w-4" />
          </button>
          <button type="button" className="composer-tool rounded-full p-2.5 text-slate-400 hover:text-white" aria-label="Dislike">
            <ThumbsDown className="h-4 w-4" />
          </button>
        </>
      )}
    </div>
  )
}

function splitRecommended(content: string): { body: string; tips: string[] } {
  const match = content.match(/\n(?:#{1,3}\s*)?(?:\*\*)?Recommended(?:\*\*)?:?\s*\n([\s\S]*)$/i)
  if (!match || match.index == null) return { body: content, tips: [] }
  const tips = match[1]
    .split('\n')
    .map((line) =>
      line
        .replace(/^\s*[-*•]\s+/, '')
        .replace(/^\s*\d+[.)]\s+/, '')
        .replace(/\*\*/g, '')
        .trim()
    )
    .filter((line) => line.length > 1 && !/^recommended:?$/i.test(line))
    .slice(0, 6)
  return { body: content.slice(0, match.index).trimEnd(), tips }
}

function MarkdownAnswer({ content }: { content: string }) {
  return (
    <div className="answer-prose">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre({ children }) {
            return <CopyableCode>{children}</CopyableCode>
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}

function CopyableCode({ children }: { children: ReactNode }) {
  const [copied, setCopied] = useState(false)

  const textOf = (node: ReactNode): string => {
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (!node || typeof node !== 'object') return ''
    if (Array.isArray(node)) return node.map(textOf).join('')
    const el = node as { props?: { children?: ReactNode } }
    return textOf(el.props?.children)
  }

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(textOf(children).replace(/\n$/, ''))
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { /* ignore */ }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onCopy}
        className="liquid-glass absolute right-2 top-2 z-10 inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold text-white"
        aria-label={copied ? 'Copied' : 'Copy code'}
      >
        {copied ? <Check className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
        {copied ? 'Copied' : 'Copy'}
      </button>
      <pre>{children}</pre>
    </div>
  )
}

function MessageBubble({
  message,
  copied,
  onCopy,
  onSpeak,
  speaking = false,
  onRecommend,
  recommendDisabled = false,
}: {
  message: ChatMessage
  copied: boolean
  onCopy: () => void
  onSpeak?: () => void
  speaking?: boolean
  onRecommend?: (text: string) => void
  recommendDisabled?: boolean
}) {
  const isUser = message.role === 'user'

  if (!isUser) {
    const { body, tips } = splitRecommended(message.content)
    return (
      <article className="mx-auto w-full max-w-[720px] animate-slide-up">
        <div className="flex items-start gap-3">
          <div className="liquid-glass-primary mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
            <Bot className="h-4 w-4 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <MarkdownAnswer content={body} />
            {tips.length > 0 && (
              <div className="recommend-block">
                <p className="recommend-label">Recommended</p>
                {tips.map((tip) => (
                  <button
                    key={tip}
                    type="button"
                    className="recommend-chip"
                    disabled={recommendDisabled}
                    onClick={() => onRecommend?.(tip)}
                  >
                    {tip}
                  </button>
                ))}
              </div>
            )}
            <MessageActions copied={copied} onCopy={onCopy} onSpeak={onSpeak} speaking={speaking} />
          </div>
        </div>
      </article>
    )
  }

  return (
    <div className="flex justify-end animate-slide-up">
      <div className="flex max-w-[85%] items-start gap-2 sm:max-w-[70%]">
        <div className="message-user">
          {message.image && (
            <img src={message.image} alt="attachment" className="mb-2 max-h-56 w-auto rounded-xl object-contain" />
          )}
          {message.fileName && (
            <p className="mb-1 flex items-center gap-1.5 text-xs text-amber-200">
              <FileText className="h-3.5 w-3.5" />
              {message.fileName}
            </p>
          )}
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-100">{message.content}</div>
          <MessageActions copied={copied} onCopy={onCopy} align="end" />
        </div>
        <div className="liquid-glass flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
          <User className="h-4 w-4 text-white" />
        </div>
      </div>
    </div>
  )
}

function TypingIndicator() {
  return (
    <div className="think-row mx-auto flex w-full max-w-[720px] items-center gap-3">
      <div className="think-orb" aria-hidden>
        <span className="think-ring" />
        <span className="think-glow" />
        <div className="liquid-glass-primary think-face">
          <Bot className="think-bot h-4 w-4" />
        </div>
      </div>
      <p className="think-label">
        Thinking
        <span className="think-wave" aria-hidden>
          <span />
          <span />
          <span />
        </span>
      </p>
    </div>
  )
}
