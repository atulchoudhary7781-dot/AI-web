import { NextRequest, NextResponse } from 'next/server'
import { requireUser } from '@/lib/requestIdentity'
import { verifyCsrf } from '@/lib/csrf'
import { rateLimit } from '@/lib/rateLimit'

export const runtime = 'nodejs'

const ELEVENLABS_API = 'https://api.elevenlabs.io/v1'
const MAX_TEXT_LENGTH = 4000
// Vercel serverless request bodies are small; leave headroom below the platform limit.
const MAX_AUDIO_BYTES = 4 * 1024 * 1024

const BROWSER_VOICES = [
  { id: 'alloy', name: 'Alloy (Neutral)', category: 'browser' },
  { id: 'echo', name: 'Echo (Male)', category: 'browser' },
  { id: 'fable', name: 'Fable (Warm)', category: 'browser' },
  { id: 'onyx', name: 'Onyx (Deep)', category: 'browser' },
  { id: 'nova', name: 'Nova (Female)', category: 'browser' },
  { id: 'shimmer', name: 'Shimmer (Soft)', category: 'browser' },
]

function apiKey() {
  return (process.env.ELEVENLABS_API_KEY || '').trim()
}

function providerError(status: number) {
  // Provider response/body ko client tak nahi bhejte — server logs me secrets leak na ho.
  const message = status === 401 || status === 403
    ? 'ElevenLabs key invalid hai ya is feature ki permission nahi hai.'
    : status === 429
      ? 'ElevenLabs quota/rate limit reached. Thodi der baad try karein.'
      : 'ElevenLabs request complete nahi hui. Dobara try karein.'
  return NextResponse.json({ error: message }, { status: 502, headers: { 'Cache-Control': 'no-store' } })
}

// GET /api/tools/voice-chat — ElevenLabs account ki available voices (key client ko kabhi nahi jaati)
export async function GET(request: NextRequest) {
  const auth = await requireUser(request)
  if (!auth.ok) return auth.response

  const key = apiKey()
  if (!key) {
    return NextResponse.json({
      configured: false,
      provider: 'browser',
      voices: BROWSER_VOICES,
      error: 'ElevenLabs enable karne ke liye Vercel me ELEVENLABS_API_KEY set karein.',
    }, { headers: { 'Cache-Control': 'no-store' } })
  }

  try {
    const response = await fetch(`${ELEVENLABS_API}/voices`, {
      headers: { 'xi-api-key': key },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) return providerError(response.status)
    const data = await response.json()
    const voices = Array.isArray(data.voices)
      ? data.voices.slice(0, 100).map((voice: any) => ({
          id: String(voice.voice_id || ''),
          name: String(voice.name || 'Voice').slice(0, 80),
          category: String(voice.category || 'voice').slice(0, 40),
          labels: voice.labels && typeof voice.labels === 'object' ? voice.labels : {},
        })).filter((voice: any) => voice.id && /^[A-Za-z0-9_-]{4,100}$/.test(voice.id))
      : []
    return NextResponse.json({ configured: true, provider: 'elevenlabs', voices }, {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    console.error('ElevenLabs voices request failed:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'ElevenLabs voices abhi load nahi ho rahi hain.' }, { status: 502 })
  }
}

// POST: authenticated + CSRF protected. TTS returns audio bytes; STT accepts multipart audio.
export async function POST(request: NextRequest) {
  const auth = await requireUser(request)
  if (!auth.ok) return auth.response
  const csrf = verifyCsrf(request)
  if (!csrf.ok) return csrf.response

  const limit = await rateLimit(`elevenlabs:${auth.user.id}`, { limit: 15, windowMs: 60_000 })
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Voice tool limit reached. Thodi der baad try karein.' }, {
      status: 429,
      headers: { 'Retry-After': String(Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000))) },
    })
  }

  const key = apiKey()
  if (!key) return NextResponse.json({ error: 'ElevenLabs key configured nahi hai.' }, { status: 503 })

  const contentLength = Number(request.headers.get('content-length') || 0)
  if (contentLength > MAX_AUDIO_BYTES + 64_000) {
    return NextResponse.json({ error: 'Recording 4 MB se chhoti rakhein; lambi recording ko chhote parts me karein.' }, { status: 413 })
  }

  try {
    if (request.headers.get('content-type')?.includes('multipart/form-data')) {
      const form = await request.formData()
      if (form.get('action') !== 'stt') {
        return NextResponse.json({ error: 'Unsupported voice action.' }, { status: 400 })
      }
      const audio = form.get('audio')
      if (!(audio instanceof Blob) || audio.size === 0) {
        return NextResponse.json({ error: 'Speech recognition ke liye audio recording chahiye.' }, { status: 400 })
      }
      if (audio.size > MAX_AUDIO_BYTES) {
        return NextResponse.json({ error: 'Recording 4 MB se chhoti rakhein; lambi recording ko chhote parts me karein.' }, { status: 413 })
      }
      const mime = audio.type || 'audio/webm'
      if (!/^audio\/(webm|wav|mpeg|mp4|ogg|x-wav|3gpp|aac)/i.test(mime)) {
        return NextResponse.json({ error: 'Unsupported audio format.' }, { status: 415 })
      }

      const upstreamForm = new FormData()
      upstreamForm.append('file', audio, 'recording.webm')
      upstreamForm.append('model_id', 'scribe_v2')
      const response = await fetch(`${ELEVENLABS_API}/speech-to-text`, {
        method: 'POST',
        headers: { 'xi-api-key': key },
        body: upstreamForm,
        cache: 'no-store',
        signal: AbortSignal.timeout(45_000),
      })
      if (!response.ok) return providerError(response.status)
      const result = await response.json()
      return NextResponse.json({ success: true, action: 'stt', text: String(result.text || '').slice(0, 20_000) }, {
        headers: { 'Cache-Control': 'no-store' },
      })
    }

    let body: any
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 })
    }
    if (body?.action !== 'tts') {
      return NextResponse.json({ error: 'Unsupported voice action.' }, { status: 400 })
    }

    const text = typeof body.text === 'string' ? body.text.trim() : ''
    const voice = typeof body.voice === 'string' ? body.voice : ''
    if (!text) return NextResponse.json({ error: 'Text-to-speech ke liye text likhein.' }, { status: 400 })
    if (text.length > MAX_TEXT_LENGTH) {
      return NextResponse.json({ error: `Text ${MAX_TEXT_LENGTH} characters se chhota hona chahiye.` }, { status: 400 })
    }
    if (!/^[A-Za-z0-9_-]{4,100}$/.test(voice)) {
      return NextResponse.json({ error: 'Dropdown se valid ElevenLabs voice select karein.' }, { status: 400 })
    }

    const response = await fetch(`${ELEVENLABS_API}/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2' }),
      cache: 'no-store',
      signal: AbortSignal.timeout(45_000),
    })
    if (!response.ok) return providerError(response.status)
    const audio = await response.arrayBuffer()
    return new NextResponse(audio, {
      headers: {
        'Content-Type': response.headers.get('content-type') || 'audio/mpeg',
        'Content-Length': String(audio.byteLength),
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    console.error('ElevenLabs voice request failed:', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'Voice request timeout ya fail ho gayi. Dobara try karein.' }, { status: 502 })
  }
}
