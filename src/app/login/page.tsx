'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Loader2, Sparkles } from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'
import { saveSessionUser } from '@/lib/session'
import { login, requestLoginOtp, verifyEmailOtp } from '@/lib/apiClient'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [mode, setMode] = useState<'password' | 'otp'>('password')
  const [codeSent, setCodeSent] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('method') === 'otp') setMode('otp')
  }, [])

  const completeLogin = (user: any) => {
    saveSessionUser({ name: user.name || email.split('@')[0], email: user.email, role: user.role })
    router.push(user.role === 'admin' ? '/admin' : '/home')
  }

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setMessage('')
    if (!email.trim() || !email.includes('@')) return setError('Please enter a valid email address')
    if (!password) return setError('Password is required')
    setIsLoading(true)
    try { const { user } = await login(email.trim(), password); completeLogin(user) }
    catch (err: any) { setError(err?.message || 'Invalid email or password') }
    finally { setIsLoading(false) }
  }

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setMessage('')
    if (!email.trim() || !email.includes('@')) return setError('Please enter a valid email address')
    setIsLoading(true)
    try {
      const result = await requestLoginOtp(email.trim())
      setCodeSent(true)
      setMessage(result.message || 'If an account exists, a sign-in code has been sent.')
    } catch (err: any) { setError(err?.message || 'Could not send sign-in code') }
    finally { setIsLoading(false) }
  }

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!/^\d{6}$/.test(code)) return setError('Enter the six-digit code from your email')
    setIsLoading(true)
    try { const { user } = await verifyEmailOtp(email.trim(), code, 'login'); completeLogin(user) }
    catch (err: any) { setError(err?.message || 'Code verification failed') }
    finally { setIsLoading(false) }
  }

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-md flex-col justify-center px-4 py-8 sm:py-14">
        <div className="liquid-panel rounded-2xl p-5 sm:p-8">
          <Link href="/home" className="liquid-glass-primary mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-2xl sm:h-14 sm:w-14" aria-label="NEXUS AI home"><Sparkles className="h-5 w-5" /></Link>
          <h1 className="text-center text-2xl font-bold tracking-tight text-white sm:text-3xl">{mode === 'otp' && codeSent ? 'Enter your sign-in code' : 'Welcome back'}</h1>
          <p className="mt-2 text-center text-sm text-slate-400">{mode === 'otp' && codeSent ? `A six-digit code was sent to ${email}` : 'Log in to continue to NEXUS AI'}</p>
          {error && <p className="mt-5 rounded-xl border border-[#3a1a1a] bg-[#1a0a0a] px-4 py-3 text-sm text-red-400" role="alert">{error}</p>}
          {message && <p className="mt-5 rounded-xl border border-[#1c3a2a] bg-[#0a1a12] px-4 py-3 text-sm text-emerald-300" role="status">{message}</p>}

          {mode === 'password' ? (
            <form onSubmit={handlePasswordLogin} className="mt-6 space-y-4">
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-white">Email</span><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@email.com" required autoComplete="email" className="input-dark" /></label>
              <label className="block"><span className="mb-1.5 flex items-center justify-between text-sm font-medium text-white"><span>Password</span><Link href="/auth/forgot-password" className="text-xs text-slate-300 underline underline-offset-2">Forgot password?</Link></span><span className="relative block"><input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" required autoComplete="current-password" className="input-dark with-icon-right" /><button type="button" onClick={() => setShowPassword(v => !v)} className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-slate-400" aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></span></label>
              <button type="submit" disabled={isLoading} className="liquid-glass-primary mt-2 flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-black disabled:opacity-70">{isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Log in with password'}</button>
              <button type="button" onClick={() => { setMode('otp'); setError(''); setMessage('') }} className="w-full py-2 text-sm font-medium text-white underline underline-offset-2">Email me a one-time code instead</button>
            </form>
          ) : !codeSent ? (
            <form onSubmit={handleRequestCode} className="mt-6 space-y-4">
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-white">Email</span><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@email.com" required autoComplete="email" className="input-dark" /></label>
              <button type="submit" disabled={isLoading} className="liquid-glass-primary flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-black disabled:opacity-70">{isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Send sign-in code'}</button>
              <button type="button" onClick={() => { setMode('password'); setError(''); setMessage('') }} className="w-full py-2 text-sm text-slate-400 underline">Use password instead</button>
            </form>
          ) : (
            <form onSubmit={handleVerifyCode} className="mt-6 space-y-4">
              <label className="block"><span className="mb-1.5 block text-sm font-medium text-white">Six-digit code</span><input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" required className="input-dark text-center text-2xl tracking-[0.5em]" /></label>
              <button type="submit" disabled={isLoading || code.length !== 6} className="liquid-glass-primary flex h-12 w-full items-center justify-center rounded-full text-sm font-semibold text-black disabled:opacity-70">{isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Verify code & log in'}</button>
              <button type="button" onClick={() => { setCodeSent(false); setCode(''); setMessage('') }} className="w-full py-2 text-sm text-slate-400 underline">Use a different email</button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-slate-400">New here? <Link href="/signup" className="font-semibold text-white underline underline-offset-2">Create account</Link></p>
        </div>
        <p className="mt-5 text-center text-sm text-slate-400">Or <Link href="/chat" className="font-medium text-white underline underline-offset-2">continue as guest</Link> · 6 chats a day</p>
      </main>
    </div>
  )
}
