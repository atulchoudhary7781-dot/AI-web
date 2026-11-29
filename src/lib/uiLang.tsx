'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export const UI_LANGS = [
  { id: 'en', label: 'English', dir: 'ltr' as const },
  { id: 'hi', label: 'Hindi', dir: 'ltr' as const },
  { id: 'es', label: 'Spanish', dir: 'ltr' as const },
  { id: 'pt', label: 'Portuguese', dir: 'ltr' as const },
  { id: 'fr', label: 'French', dir: 'ltr' as const },
  { id: 'de', label: 'German', dir: 'ltr' as const },
  { id: 'ar', label: 'Arabic', dir: 'rtl' as const },
  { id: 'zh', label: 'Chinese', dir: 'ltr' as const },
  { id: 'ja', label: 'Japanese', dir: 'ltr' as const },
] as const

export type UiLang = (typeof UI_LANGS)[number]['id']

type Chrome = {
  home: string
  chat: string
  pricing: string
  dashboard: string
  settings: string
  help: string
  login: string
  getStarted: string
  profile: string
  logout: string
  pro: string
  newChat: string
  recentChats: string
  mainMenu: string
  upgradePro: string
  askAnything: string
  placeholder: string
  disclaimer: string
  language: string
  languageHint: string
  notifications: string
  alertsOn: string
  alertsOff: string
  preferences: string
  settingsSub: string
  signInContinue: string
  limitFull: string
}

const EN: Chrome = {
  home: 'Home',
  chat: 'Chat',
  pricing: 'Pricing',
  dashboard: 'Token usage',
  settings: 'Settings',
  help: 'Help',
  login: 'Login',
  getStarted: 'Get Started',
  profile: 'Profile',
  logout: 'Logout',
  pro: 'PRO',
  newChat: 'New Chat',
  recentChats: 'Recent Chats',
  mainMenu: 'Main Menu',
  upgradePro: 'Upgrade Pro',
  askAnything: 'Ask anything — writing, code, research, files, or ideas.',
  placeholder: 'Ask NEXUS AI anything…',
  disclaimer: 'Nexus is AI and can make mistakes.',
  language: 'Language',
  languageHint: 'Chrome follows this. Chat replies in the language you type.',
  notifications: 'Notifications',
  alertsOn: 'Email alerts on',
  alertsOff: 'Email alerts off',
  preferences: 'Preferences',
  settingsSub: 'Language and notifications',
  signInContinue: 'Sign in to continue chatting',
  limitFull: "Today's limit is full — come back at local midnight",
}

const STRINGS: Record<UiLang, Chrome> = {
  en: EN,
  hi: {
    ...EN,
    home: 'होम',
    chat: 'चैट',
    pricing: 'कीमत',
    dashboard: 'टोकन उपयोग',
    settings: 'सेटिंग्स',
    help: 'मदद',
    login: 'लॉगिन',
    getStarted: 'शुरू करें',
    profile: 'प्रोफ़ाइल',
    logout: 'लॉगआउट',
    newChat: 'नई चैट',
    recentChats: 'हाल की चैट',
    mainMenu: 'मुख्य मेन्यू',
    upgradePro: 'प्रो लें',
    askAnything: 'कुछ भी पूछें — लेखन, कोड, रिसर्च, फ़ाइलें या आइडिया।',
    placeholder: 'NEXUS AI से कुछ भी पूछें…',
    disclaimer: 'Nexus AI है और गलती कर सकता है।',
    language: 'भाषा',
    languageHint: 'मेन्यू इस भाषा में। जवाब उसी भाषा में जिस में आप लिखें।',
    notifications: 'सूचनाएँ',
    alertsOn: 'ईमेल अलर्ट चालू',
    alertsOff: 'ईमेल अलर्ट बंद',
    preferences: 'पसंद',
    settingsSub: 'भाषा और सूचनाएँ',
  },
  es: {
    ...EN,
    home: 'Inicio',
    chat: 'Chat',
    pricing: 'Precios',
    dashboard: 'Uso de tokens',
    settings: 'Ajustes',
    help: 'Ayuda',
    login: 'Entrar',
    getStarted: 'Empezar',
    profile: 'Perfil',
    logout: 'Salir',
    newChat: 'Chat nuevo',
    recentChats: 'Chats recientes',
    mainMenu: 'Menú',
    upgradePro: 'Pasar a Pro',
    askAnything: 'Pregunta lo que sea — texto, código, investigación, archivos o ideas.',
    placeholder: 'Pregunta lo que sea a NEXUS AI…',
    disclaimer: 'Nexus es IA y puede equivocarse.',
    language: 'Idioma',
    languageHint: 'El menú usa este idioma. El chat responde en el idioma en que escribes.',
    notifications: 'Avisos',
    alertsOn: 'Avisos por email sí',
    alertsOff: 'Avisos por email no',
    preferences: 'Preferencias',
    settingsSub: 'Idioma y avisos',
  },
  pt: {
    ...EN,
    home: 'Início',
    chat: 'Chat',
    pricing: 'Preços',
    dashboard: 'Uso de tokens',
    settings: 'Definições',
    help: 'Ajuda',
    login: 'Entrar',
    getStarted: 'Começar',
    profile: 'Perfil',
    logout: 'Sair',
    newChat: 'Novo chat',
    recentChats: 'Chats recentes',
    mainMenu: 'Menu',
    upgradePro: 'Assinar Pro',
    askAnything: 'Pergunte qualquer coisa — texto, código, pesquisa, ficheiros ou ideias.',
    placeholder: 'Pergunte qualquer coisa ao NEXUS AI…',
    disclaimer: 'Nexus é IA e pode errar.',
    language: 'Idioma',
    languageHint: 'O menu segue este idioma. O chat responde na língua em que escreves.',
    notifications: 'Notificações',
    alertsOn: 'Alertas de email ligados',
    alertsOff: 'Alertas de email desligados',
    preferences: 'Preferências',
    settingsSub: 'Idioma e notificações',
  },
  fr: {
    ...EN,
    home: 'Accueil',
    chat: 'Chat',
    pricing: 'Tarifs',
    dashboard: 'Usage des jetons',
    settings: 'Réglages',
    help: 'Aide',
    login: 'Connexion',
    getStarted: 'Commencer',
    profile: 'Profil',
    logout: 'Déconnexion',
    newChat: 'Nouveau chat',
    recentChats: 'Chats récents',
    mainMenu: 'Menu',
    upgradePro: 'Passer Pro',
    askAnything: 'Demandez n’importe quoi — texte, code, recherche, fichiers ou idées.',
    placeholder: 'Demandez n’importe quoi à NEXUS AI…',
    disclaimer: 'Nexus est une IA et peut se tromper.',
    language: 'Langue',
    languageHint: 'Le menu suit cette langue. Le chat répond dans la langue que vous tapez.',
    notifications: 'Notifications',
    alertsOn: 'Alertes e-mail activées',
    alertsOff: 'Alertes e-mail désactivées',
    preferences: 'Préférences',
    settingsSub: 'Langue et notifications',
  },
  de: {
    ...EN,
    home: 'Start',
    chat: 'Chat',
    pricing: 'Preise',
    dashboard: 'Token-Nutzung',
    settings: 'Einstellungen',
    help: 'Hilfe',
    login: 'Anmelden',
    getStarted: 'Loslegen',
    profile: 'Profil',
    logout: 'Abmelden',
    newChat: 'Neuer Chat',
    recentChats: 'Letzte Chats',
    mainMenu: 'Menü',
    upgradePro: 'Pro holen',
    askAnything: 'Frag alles — Text, Code, Recherche, Dateien oder Ideen.',
    placeholder: 'Frag NEXUS AI alles…',
    disclaimer: 'Nexus ist KI und kann irren.',
    language: 'Sprache',
    languageHint: 'Das Menü folgt dieser Sprache. Der Chat antwortet in der Sprache, in der du schreibst.',
    notifications: 'Hinweise',
    alertsOn: 'E-Mail-Hinweise an',
    alertsOff: 'E-Mail-Hinweise aus',
    preferences: 'Einstellungen',
    settingsSub: 'Sprache und Hinweise',
  },
  ar: {
    ...EN,
    home: 'الرئيسية',
    chat: 'محادثة',
    pricing: 'الأسعار',
    dashboard: 'استخدام الرموز',
    settings: 'الإعدادات',
    help: 'مساعدة',
    login: 'دخول',
    getStarted: 'ابدأ',
    profile: 'الملف',
    logout: 'خروج',
    newChat: 'محادثة جديدة',
    recentChats: 'المحادثات الأخيرة',
    mainMenu: 'القائمة',
    upgradePro: 'الترقية إلى برو',
    askAnything: 'اسأل أي شيء — كتابة، برمجة، بحث، ملفات أو أفكار.',
    placeholder: 'اسأل NEXUS AI أي شيء…',
    disclaimer: 'Nexus ذكاء اصطناعي وقد يخطئ.',
    language: 'اللغة',
    languageHint: 'القائمة بهذه اللغة. الردود بلغة ما تكتبه.',
    notifications: 'التنبيهات',
    alertsOn: 'تنبيهات البريد تعمل',
    alertsOff: 'تنبيهات البريد متوقفة',
    preferences: 'التفضيلات',
    settingsSub: 'اللغة والتنبيهات',
  },
  zh: {
    ...EN,
    home: '首页',
    chat: '对话',
    pricing: '价格',
    dashboard: 'Token 用量',
    settings: '设置',
    help: '帮助',
    login: '登录',
    getStarted: '开始',
    profile: '资料',
    logout: '退出',
    newChat: '新对话',
    recentChats: '最近对话',
    mainMenu: '菜单',
    upgradePro: '升级 Pro',
    askAnything: '随便问 — 写作、代码、研究、文件或想法。',
    placeholder: '问 NEXUS AI 任何问题…',
    disclaimer: 'Nexus 是 AI，可能会出错。',
    language: '语言',
    languageHint: '菜单用此语言。对话按你输入的语言回答。',
    notifications: '通知',
    alertsOn: '邮件通知开',
    alertsOff: '邮件通知关',
    preferences: '偏好',
    settingsSub: '语言和通知',
  },
  ja: {
    ...EN,
    home: 'ホーム',
    chat: 'チャット',
    pricing: '料金',
    dashboard: 'トークン使用量',
    settings: '設定',
    help: 'ヘルプ',
    login: 'ログイン',
    getStarted: '始める',
    profile: 'プロフィール',
    logout: 'ログアウト',
    newChat: '新しいチャット',
    recentChats: '最近のチャット',
    mainMenu: 'メニュー',
    upgradePro: 'Pro にアップグレード',
    askAnything: '何でも聞いてください — 文章、コード、調査、ファイル、アイデア。',
    placeholder: 'NEXUS AI に何でも聞く…',
    disclaimer: 'Nexus は AI であり、間違えることがあります。',
    language: '言語',
    languageHint: 'メニューはこの言語。返信は入力した言語です。',
    notifications: '通知',
    alertsOn: 'メール通知オン',
    alertsOff: 'メール通知オフ',
    preferences: '設定',
    settingsSub: '言語と通知',
  },
}

function isUiLang(value: string | null | undefined): value is UiLang {
  return !!value && UI_LANGS.some((item) => item.id === value)
}

export function labelToLang(label: string | null | undefined): UiLang | null {
  if (!label) return null
  const hit = UI_LANGS.find((item) => item.label === label || item.id === label)
  return hit ? hit.id : null
}

export function detectUiLang(): UiLang {
  if (typeof window === 'undefined') return 'en'
  const stored = labelToLang(localStorage.getItem('nexus_language')) || labelToLang(localStorage.getItem('nexus-locale'))
  if (stored) return stored
  const nav = (navigator.language || 'en').toLowerCase()
  if (nav.startsWith('hi')) return 'hi'
  if (nav.startsWith('es')) return 'es'
  if (nav.startsWith('pt')) return 'pt'
  if (nav.startsWith('fr')) return 'fr'
  if (nav.startsWith('de')) return 'de'
  if (nav.startsWith('ar')) return 'ar'
  if (nav.startsWith('zh')) return 'zh'
  if (nav.startsWith('ja')) return 'ja'
  return 'en'
}

export function applyUiLang(lang: UiLang) {
  if (typeof document === 'undefined') return
  const meta = UI_LANGS.find((item) => item.id === lang) || UI_LANGS[0]
  document.documentElement.lang = meta.id
  document.documentElement.dir = meta.dir
}

type Ctx = {
  lang: UiLang
  setLang: (lang: UiLang) => void
  t: Chrome
  dir: 'ltr' | 'rtl'
}

const UiLangContext = createContext<Ctx | null>(null)

export function UiLangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<UiLang>('en')

  useEffect(() => {
    const next = detectUiLang()
    setLangState(next)
    applyUiLang(next)
    const onChange = () => {
      const fresh = detectUiLang()
      setLangState(fresh)
      applyUiLang(fresh)
    }
    window.addEventListener('nexus-language', onChange)
    return () => window.removeEventListener('nexus-language', onChange)
  }, [])

  const setLang = useCallback((next: UiLang) => {
    const meta = UI_LANGS.find((item) => item.id === next) || UI_LANGS[0]
    localStorage.setItem('nexus_language', meta.label)
    localStorage.setItem('nexus-locale', meta.id)
    applyUiLang(meta.id)
    setLangState(meta.id)
    window.dispatchEvent(new Event('nexus-language'))
  }, [])

  const value = useMemo<Ctx>(() => {
    const meta = UI_LANGS.find((item) => item.id === lang) || UI_LANGS[0]
    return { lang, setLang, t: STRINGS[lang] || EN, dir: meta.dir }
  }, [lang, setLang])

  return <UiLangContext.Provider value={value}>{children}</UiLangContext.Provider>
}

export function useUiLang() {
  const ctx = useContext(UiLangContext)
  if (!ctx) {
    return { lang: 'en' as UiLang, setLang: () => {}, t: EN, dir: 'ltr' as const }
  }
  return ctx
}
