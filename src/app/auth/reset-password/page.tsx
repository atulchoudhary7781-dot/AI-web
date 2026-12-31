'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Loader2, Sparkles } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'
import { resetPassword, validatePasswordResetToken } from '@/lib/apiClient'

export default function ResetPasswordPage() {
  const [token, setToken] = useState('')
  const [checking, setChecking] = useState(true)
  const [valid, setValid] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    const resetToken = new URLSearchParams(window.location.search).get('token') || ''
    setToken(resetToken)
    if (!resetToken) {
      setError('This reset link is missing or invalid. Request a new one.')
      setChecking(false)
      return
    }
    validatePasswordResetToken(resetToken)
      .then(result => {
        setValid(result.valid)
        if (!result.valid) setError(result.error || 'This reset link is invalid or expired.')
      })
      .catch((err: any) => setError(err?.message || 'This reset link is invalid or expired.'))
      .finally(() => setChecking(false))
  }, [])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirmPassword) return setError('Passwords do not match.')
    setLoading(true)
    try {
      await resetPassword(token, password)
      setDone(true)
      setValid(false)
    } catch (err: any) {
      setError(err?.message || 'Could not reset the password. Request a new link and try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-10 sm:py-16">
        <section className="liquid-panel rounded-2xl p-5 sm:p-8">
          <Link href="/home" className="liquid-glass-primary mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-2xl" aria-label="NEXUS AI home">
            <Sparkles className="h-5 w-5" />
          </Link>
          <h1 className="text-center text-2xl font-bold text-white">Reset password</h1>
          <p className="mt-2 text-center text-sm text-slate-400">Choose a new password for your account.</p>

          {error && <p className="mt-5 rounded-xl border border-[#3a1a1a] bg-[#1a0a0a] px-4 py-3 text-sm text-red-400" role="alert">{error}</p>}
          {checking ? (
            <div className="mt-8 flex justify-center text-slate-300" aria-label="Checking reset link"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : done ? (
            <div className="mt-6 space-y-4">
              <p className="rounded-xl border border-[#1c3a2a] bg-[#0a1a12] px-4 py-3 text-sm text-emerald-300" role="status">Password changed. You can now sign in with it.</p>
              <Link href="/login" className="liquid-glass-primary flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-black">Go to login</Link>
            </div>
          ) : valid ? (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-white">New password</span><input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="new-password" minLength={8} required className="input-dark" /></label>
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-white">Confirm new password</span><input type="password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={8} required className="input-dark" /></label>
              <button type="submit" disabled={loading} className="liquid-glass-primary flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-black disabled:opacity-70">
                {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Save new password'}
              </button>
            </form>
          ) : (
            <p className="mt-6 text-center text-sm text-slate-400">Request a fresh reset link from the <Link href="/auth/forgot-password" className="font-semibold text-white underline underline-offset-2">forgot password page</Link>.</p>
          )}
          <p className="mt-6 text-center text-sm text-slate-400"><Link href="/login" className="font-semibold text-white underline underline-offset-2">Back to login</Link></p>
        </section>
      </main>
    </div>
  )
}
