'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell, Palette, ChevronLeft } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'

export default function SettingsPage() {
  const [notifications, setNotifications] = useState(true)
  const [language, setLanguage] = useState('English')

  useEffect(() => {
    setNotifications(localStorage.getItem('nexus_notifications') !== 'off')
    setLanguage(localStorage.getItem('nexus_language') || 'English')
  }, [])

  const handleNotifications = (on: boolean) => {
    setNotifications(on)
    localStorage.setItem('nexus_notifications', on ? 'on' : 'off')
  }

  const handleLanguage = (value: string) => {
    setLanguage(value)
    localStorage.setItem('nexus_language', value)
  }

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <div className="border-b border-white/10">
        <div className="max-w-4xl mx-auto px-3 sm:px-4 md:px-8 py-5 sm:py-6">
          <div className="flex items-center gap-4">
            <Link
              href="/home"
              className="liquid-glass flex h-10 w-10 items-center justify-center rounded-xl text-amber-100"
              aria-label="Back"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white">Settings</h1>
              <p className="text-sm text-gray-400 mt-1">Language and notifications</p>
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-4xl mx-auto px-3 sm:px-4 md:px-8 py-6 sm:py-8 pb-16">
        <section className="liquid-panel rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 rounded-xl bg-violet-500/15">
              <Palette className="w-5 h-5 text-violet-400" />
            </div>
            <h2 className="text-lg font-semibold text-white">Preferences</h2>
          </div>

          <div className="space-y-6">
            <div className="flex items-center justify-between gap-4 py-2">
              <div>
                <p className="font-medium text-white">Language</p>
                <p className="text-sm text-gray-500 mt-0.5">Select your preferred language</p>
              </div>
              <select
                value={language}
                onChange={(e) => handleLanguage(e.target.value)}
                className="bg-[#0a0a0f] border border-white/[0.1] rounded-lg px-3 py-2 text-white text-sm outline-none focus:border-amber-400/50"
              >
                <option>English</option>
                <option>Hindi</option>
                <option>Spanish</option>
              </select>
            </div>

            <hr className="border-white/[0.08]" />

            <div className="flex items-center justify-between gap-4 py-2">
              <div>
                <p className="font-medium text-white flex items-center gap-2">
                  <Bell className="w-4 h-4" />
                  Notifications
                </p>
                <p className="text-sm text-gray-500 mt-0.5">{notifications ? 'Email alerts on' : 'Email alerts off'}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notifications}
                aria-label="Notifications"
                onClick={() => handleNotifications(!notifications)}
                className={`relative inline-flex h-7 w-[3.25rem] shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                  notifications
                    ? 'border-cyan-400/50 bg-gradient-to-r from-amber-400 to-orange-500'
                    : 'border-white/20 bg-white/10'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-md transition-transform duration-200 ${
                    notifications ? 'translate-x-7' : 'translate-x-1'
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
