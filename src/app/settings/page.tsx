'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'
import { UI_LANGS, useUiLang } from '@/lib/uiLang'

export default function SettingsPage() {
  const [notifications, setNotifications] = useState(true)
  const { lang, setLang, t } = useUiLang()

  useEffect(() => {
    setNotifications(localStorage.getItem('nexus_notifications') !== 'off')
  }, [])

  const handleNotifications = (on: boolean) => {
    setNotifications(on)
    localStorage.setItem('nexus_notifications', on ? 'on' : 'off')
  }

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <main className="mx-auto w-full max-w-md px-4 py-8 sm:py-12">
        <div className="mb-6 flex items-center gap-3">
          <Link
            href="/home"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#2a2a2a] text-white"
            aria-label="Back"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-white sm:text-3xl">{t.settings}</h1>
            <p className="mt-0.5 text-sm text-slate-400">{t.settingsSub}</p>
          </div>
        </div>

        <section className="liquid-panel rounded-2xl p-5 sm:p-8">
          <h2 className="mb-5 text-lg font-semibold text-white">{t.preferences}</h2>

          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium text-white">{t.language}</p>
                <p className="mt-0.5 text-sm text-slate-400">{t.languageHint}</p>
              </div>
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as typeof lang)}
                aria-label={t.language}
                className="input-dark w-full sm:w-44"
              >
                {UI_LANGS.map((item) => (
                  <option key={item.id} value={item.id} className="bg-black text-white">
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <hr className="border-[#2a2a2a]" />

            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-medium text-white">{t.notifications}</p>
                <p className="mt-0.5 text-sm text-slate-400">
                  {notifications ? t.alertsOn : t.alertsOff}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifications}
                aria-label={t.notifications}
                onClick={() => handleNotifications(!notifications)}
                className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border ${
                  notifications ? 'border-white bg-white' : 'border-[#555] bg-[#111111]'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 rounded-full transition-transform ${
                    notifications ? 'translate-x-7 bg-black' : 'translate-x-1 bg-white'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
