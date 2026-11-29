export type SearchHit = {
  title: string
  url: string
  snippet: string
  source: string
}

const UA = 'NEXUS-AI/1.0 (https://ai-web-rho-fawn.vercel.app)'

export function needsLiveWeb(message: string): boolean {
  const t = message.trim()
  if (!t || t.length > 500) return false
  if (
    /^(write|code|debug|refactor|explain this (code|function|error)|fix this)\b/i.test(t) &&
    !/\b(today|aaj|news)\b/i.test(t)
  ) {
    return false
  }
  return /\b(today|tonight|aaj|abhi|latest|breaking|news|headline|headlines|current|live|score|weather|stock|share price|gold rate|petrol|election|who won|kya hua|aaj ki|happening|this week|this month|right now|update|trending|prime minister|president|match|scorecard|hoy|noticias|aujourd'hui|actu|nachrichten|heute|oggi|notizie|hoje|notícias|сегодня|новости|اليوم|أخبار|今天|新闻|今日|ニュース|오늘|뉴스)\b/i.test(
    t
  )
}

function decodeXml(value: string) {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function tag(block: string, name: string) {
  const match = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)<\\/${name}>`, 'i'))
  return match ? decodeXml(match[1]) : ''
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'web'
  }
}

async function fetchText(url: string, ms = 6500): Promise<string> {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'text/html,application/json,application/rss+xml,application/xml,text/xml,*/*' },
    signal: AbortSignal.timeout(ms),
    redirect: 'follow',
  })
  if (!res.ok) throw new Error(`search ${res.status}`)
  return res.text()
}

function newsLocale(timeZone: string) {
  if (timeZone === 'Asia/Kolkata' || timeZone === 'Asia/Calcutta') {
    return { hl: 'en-IN', gl: 'IN', ceid: 'IN:en' }
  }
  if (timeZone.startsWith('Europe/London')) {
    return { hl: 'en-GB', gl: 'GB', ceid: 'GB:en' }
  }
  return { hl: 'en-US', gl: 'US', ceid: 'US:en' }
}

async function searchGoogleNews(query: string, timeZone: string): Promise<SearchHit[]> {
  const { hl, gl, ceid } = newsLocale(timeZone)
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${hl}&gl=${gl}&ceid=${ceid}`
  const xml = await fetchText(url)
  const chunks = xml.split(/<item>/i).slice(1, 7)
  const hits: SearchHit[] = []
  for (const chunk of chunks) {
    const title = tag(chunk, 'title')
    const link = tag(chunk, 'link')
    const snippet = tag(chunk, 'description')
    if (!title || !link) continue
    hits.push({
      title: title.slice(0, 180),
      url: link.slice(0, 500),
      snippet: snippet.slice(0, 280) || title,
      source: hostOf(link),
    })
  }
  return hits
}

async function searchDuckDuckGo(query: string): Promise<SearchHit[]> {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`
  const raw = await fetchText(url)
  const data = JSON.parse(raw) as {
    AbstractText?: string
    AbstractURL?: string
    Heading?: string
    AbstractSource?: string
    RelatedTopics?: Array<{ Text?: string; FirstURL?: string; Topics?: Array<{ Text?: string; FirstURL?: string }> }>
  }
  const hits: SearchHit[] = []
  if (data.AbstractText && data.AbstractURL) {
    hits.push({
      title: (data.Heading || query).slice(0, 180),
      url: data.AbstractURL.slice(0, 500),
      snippet: data.AbstractText.slice(0, 280),
      source: data.AbstractSource || hostOf(data.AbstractURL),
    })
  }
  const topics = data.RelatedTopics || []
  for (const topic of topics) {
    const rows = topic.Topics?.length ? topic.Topics : [topic]
    for (const row of rows) {
      if (!row.Text || !row.FirstURL) continue
      hits.push({
        title: row.Text.split(' - ')[0].slice(0, 180),
        url: row.FirstURL.slice(0, 500),
        snippet: row.Text.slice(0, 280),
        source: hostOf(row.FirstURL),
      })
      if (hits.length >= 6) return hits
    }
  }
  return hits
}

async function searchWikipedia(query: string): Promise<SearchHit[]> {
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=3&utf8=&format=json`
  const raw = await fetchText(url)
  const data = JSON.parse(raw) as {
    query?: { search?: Array<{ title: string; snippet: string; pageid: number }> }
  }
  const rows = data.query?.search || []
  return rows.map((row) => ({
    title: row.title.slice(0, 180),
    url: `https://en.wikipedia.org/?curid=${row.pageid}`,
    snippet: decodeXml(row.snippet || '').slice(0, 280),
    source: 'wikipedia.org',
  }))
}

export async function searchWeb(query: string, timeZone: string): Promise<SearchHit[]> {
  const q = query.replace(/\s+/g, ' ').trim().slice(0, 180)
  if (!q) return []
  const settled = await Promise.allSettled([
    searchGoogleNews(q, timeZone),
    searchDuckDuckGo(q),
    searchWikipedia(q),
  ])
  const merged: SearchHit[] = []
  const seen = new Set<string>()
  for (const item of settled) {
    if (item.status !== 'fulfilled') continue
    for (const hit of item.value) {
      const key = hit.url.replace(/\/+$/, '').toLowerCase()
      if (!key || seen.has(key)) continue
      seen.add(key)
      merged.push(hit)
      if (merged.length >= 8) return merged
    }
  }
  return merged
}

export function formatSearchContext(hits: SearchHit[], nowIso: string): string {
  if (!hits.length) return ''
  const lines = hits.slice(0, 5).map((hit, i) => {
    return `${i + 1}. ${hit.title} — ${hit.source}`
  })
  return [
    `LIVE WEB SEARCH is always on. Results fetched ${nowIso}:`,
    ...lines,
    'Use these sources for anything about today or current events. Name the source. If they conflict, say so. Do not invent headlines that are not in this list.',
  ].join('\n')
}
