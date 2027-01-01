'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  User, Shield,
  CheckCircle, Trash2, UserX, X,
  Clock, ChevronLeft
} from 'lucide-react'
import SiteHeader from '@/components/layout/SiteHeader'
import { getSessionUser, saveSessionUser } from '@/lib/session'
import { fetchMe, requestEmailVerificationOtp, requestPasswordChangeOtp, verifyAccountOtp } from '@/lib/apiClient'

function readSavedUser() {
  if (typeof window === 'undefined') return { name: '', email: '' }
  try {
    const raw = localStorage.getItem('nexus_user')
    if (!raw) return { name: '', email: '' }
    const parsed = JSON.parse(raw) as { name?: string; email?: string }
    return { name: parsed.name || '', email: parsed.email || '' }
  } catch {
    return { name: '', email: '' }
  }
}

export default function ProfilePage() {
  const [userName, setUserName] = useState('')
  const [userEmail, setUserEmail] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordOtp, setPasswordOtp] = useState('')
  const [passwordChangePending, setPasswordChangePending] = useState(false)
  const [passwordChangeLoading, setPasswordChangeLoading] = useState(false)
  const [emailOtp, setEmailOtp] = useState('')
  const [emailVerifyPending, setEmailVerifyPending] = useState(false)
  const [emailVerifyLoading, setEmailVerifyLoading] = useState(false)
  const [emailVerified, setEmailVerified] = useState(false)
  const [showDeactivateModal, setShowDeactivateModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [isDeactivating, setIsDeactivating] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let cancelled = false
    fetchMe().then(({ user }) => {
      if (cancelled) return
      setIsLoggedIn(Boolean(user))
      if (user) {
        setUserName(user.name || '')
        setUserEmail(user.email)
        setEmailVerified(user.emailVerified)
      } else {
        const cached = getSessionUser() || readSavedUser()
        setUserName(cached.name)
        setUserEmail(cached.email)
        setEmailVerified(false)
      }
    })
    const avatar = localStorage.getItem('nexus_avatar')
    if (avatar) setAvatarUrl(avatar)
    return () => { cancelled = true }
  }, [])

  const flash = (text: string) => {
    setNotice(text)
    setTimeout(() => setNotice(''), 3000)
  }

  const handleSaveProfile = () => {
    const name = userName.trim()
    const email = userEmail.trim()
    if (!name) return flash('Please enter your name')
    if (!email.includes('@')) return flash('Please enter a valid email')
    setIsSaving(true)
    const existing = readSavedUser()
    const next = { ...existing, name, email }
    localStorage.setItem('nexus_user', JSON.stringify(next))
    saveSessionUser({ name, email })
    setTimeout(() => {
      setIsSaving(false)
      flash('Profile updated successfully')
    }, 400)
  }

  const handleAvatar = (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return flash('Choose a JPG, PNG or GIF')
    if (file.size > 2 * 1024 * 1024) return flash('Avatar must be under 2MB')
    const reader = new FileReader()
    reader.onload = () => {
      const url = String(reader.result || '')
      setAvatarUrl(url)
      localStorage.setItem('nexus_avatar', url)
      flash('Avatar updated')
    }
    reader.readAsDataURL(file)
  }

  const handleUpdatePassword = async () => {
    if (currentPassword.length < 1) return flash('Enter your current password')
    if (newPassword.length < 8) return flash('New password must be at least 8 characters')
    setPasswordChangeLoading(true)
    try {
      const result = await requestPasswordChangeOtp(currentPassword, newPassword)
      setPasswordChangePending(true)
      setPasswordOtp('')
      flash(result.message)
    } catch (error: any) {
      flash(error?.message || 'Could not start the password change')
    } finally {
      setPasswordChangeLoading(false)
    }
  }

  const handleConfirmPasswordChange = async () => {
    if (!/^\d{6}$/.test(passwordOtp)) return flash('Enter the six-digit code')
    setPasswordChangeLoading(true)
    try {
      const result = await verifyAccountOtp(userEmail, passwordOtp, 'password-change')
      setPasswordChangePending(false)
      setPasswordOtp('')
      setCurrentPassword('')
      setNewPassword('')
      flash(result.message || 'Password changed successfully')
    } catch (error: any) {
      flash(error?.message || 'The code is invalid or expired')
    } finally {
      setPasswordChangeLoading(false)
    }
  }

  const handleVerifyEmail = async () => {
    setEmailVerifyLoading(true)
    try {
      const result = await requestEmailVerificationOtp()
      if (result.alreadyVerified) {
        setEmailVerified(true)
        return flash('Your email is already verified')
      }
      setEmailVerifyPending(true)
      setEmailOtp('')
      flash(result.message)
    } catch (error: any) {
      flash(error?.message || 'Could not send the verification code')
    } finally {
      setEmailVerifyLoading(false)
    }
  }

  const handleConfirmEmail = async () => {
    if (!/^\d{6}$/.test(emailOtp)) return flash('Enter the six-digit code')
    setEmailVerifyLoading(true)
    try {
      await verifyAccountOtp(userEmail, emailOtp, 'email-verification')
      setEmailVerified(true)
      setEmailVerifyPending(false)
      setEmailOtp('')
      flash('Email verified successfully')
    } catch (error: any) {
      flash(error?.message || 'The code is invalid or expired')
    } finally {
      setEmailVerifyLoading(false)
    }
  }

  const handleDeactivateAccount = async () => {
    setIsDeactivating(true)
    await new Promise((r) => setTimeout(r, 600))
    localStorage.removeItem('nexus_user')
    localStorage.removeItem('nexus_auth')
    setShowDeactivateModal(false)
    setIsDeactivating(false)
    window.location.href = '/login?message=deactivated'
  }

  const handleDeleteAccount = async () => {
    setIsDeleting(true)
    await new Promise((r) => setTimeout(r, 600))
    localStorage.clear()
    sessionStorage.clear()
    setShowDeleteModal(false)
    setIsDeleting(false)
    window.location.href = '/'
  }

  const initial = (userName.trim()[0] || 'A').toUpperCase()

  return (
    <div className="page-shell min-h-screen">
      <SiteHeader />
      <div className="border-b border-white/10">
        <div className="max-w-4xl mx-auto px-3 sm:px-4 md:px-8 py-5 sm:py-6">
          <div className="flex items-center gap-4">
            <Link
              href="/chat"
              className="liquid-glass flex h-10 w-10 items-center justify-center rounded-xl text-amber-100"
              aria-label="Back to chat"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white">Profile</h1>
              <p className="text-sm text-gray-400 mt-1">Your account, plan, and security</p>
            </div>
          </div>
        </div>
      </div>

      {notice && (
        <div className="max-w-4xl mx-auto px-3 sm:px-4 md:px-8 pt-6">
          <div className="flex items-center gap-3 p-4 rounded-xl bg-green-500/10 border border-green-500/20">
            <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />
            <p className="text-green-400">{notice}</p>
          </div>
        </div>
      )}

      <main className="max-w-4xl mx-auto px-3 sm:px-4 md:px-8 py-6 sm:py-8 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <section className="liquid-panel rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2.5 rounded-xl bg-amber-500/15">
                  <User className="w-5 h-5 text-amber-300" />
                </div>
                <h2 className="text-lg font-semibold text-white">Profile</h2>
              </div>

              {!isLoggedIn ? (
                <div className="rounded-xl border border-[#2a2a2a] bg-[#111111] p-5 text-center">
                  <p className="text-sm font-medium text-white">
                    Login or create an account to set up your profile.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-3">
                    <Link
                      href="/login"
                      className="rounded-lg border border-[#2a2a2a] px-4 py-2 text-sm font-semibold text-white"
                    >
                      Login
                    </Link>
                    <Link
                      href="/signup"
                      className="liquid-glass-primary rounded-lg px-4 py-2 text-sm font-semibold text-black"
                    >
                      Create Account
                    </Link>
                  </div>
                </div>
              ) : (
              <div className="space-y-5">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-2xl font-bold text-white overflow-hidden">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      initial
                    )}
                  </div>
                  <div>
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/gif,image/webp"
                      className="hidden"
                      onChange={(e) => {
                        handleAvatar(e.target.files?.[0])
                        e.target.value = ''
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="px-4 py-2 bg-white/[0.06] hover:bg-white/[0.1] text-gray-300 text-sm rounded-lg border border-white/[0.08]"
                    >
                      Change Avatar
                    </button>
                    <p className="text-xs text-gray-500 mt-1.5">JPG, PNG or GIF. Max 2MB.</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-medium text-gray-300">Name</label>
                  <input
                    type="text"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="e.g. Atul Choudhary"
                    className="input-dark placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-300">
                    Email
                    <span className={`flex items-center gap-1 text-xs ${emailVerified ? 'text-emerald-400' : 'text-amber-300'}`}>
                      <Clock className="w-3.5 h-3.5" />
                      {emailVerified ? 'Verified' : 'Not Verified'}
                    </span>
                  </label>
                  <input
                    type="email"
                    value={userEmail}
                    readOnly
                    aria-readonly="true"
                    className="input-dark placeholder:text-slate-500 opacity-80"
                  />
                  {!emailVerified && (
                    <div className="mt-2 space-y-3 rounded-lg border border-amber-400/20 bg-amber-500/10 p-3">
                      <p className="text-sm text-amber-300">Verify this account email with a one-time code.</p>
                      {!emailVerifyPending ? (
                        <button
                          type="button"
                          onClick={handleVerifyEmail}
                          disabled={emailVerifyLoading}
                          className="px-4 py-2 border border-amber-400/30 text-amber-300 hover:bg-amber-500/10 rounded-lg text-sm font-medium disabled:opacity-60"
                        >
                          {emailVerifyLoading ? 'Sending code…' : 'Send verification code'}
                        </button>
                      ) : (
                        <div className="space-y-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={6}
                            value={emailOtp}
                            onChange={event => setEmailOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="Six-digit code"
                            className="input-dark text-center tracking-[0.4em]"
                          />
                          <button type="button" onClick={handleConfirmEmail} disabled={emailVerifyLoading || emailOtp.length !== 6} className="px-4 py-2 rounded-lg border border-emerald-400/30 text-emerald-300 disabled:opacity-60">
                            {emailVerifyLoading ? 'Verifying…' : 'Verify email'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={isSaving}
                  className="liquid-glass-primary px-8 py-3 text-black font-semibold rounded-xl disabled:opacity-70"
                >
                  {isSaving ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
              )}
            </section>

            <section className="liquid-panel rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2.5 rounded-xl bg-green-500/15">
                  <Shield className="w-5 h-5 text-green-400" />
                </div>
                <h2 className="text-lg font-semibold text-white">Security</h2>
              </div>

              <div className="space-y-4">
                {!passwordChangePending ? (
                  <>
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-300">Current Password</label>
                      <input type="password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} placeholder="Enter current password" autoComplete="current-password" className="input-dark placeholder:text-slate-500" />
                    </div>
                    <div className="space-y-2">
                      <label className="block text-sm font-medium text-gray-300">New Password</label>
                      <input type="password" value={newPassword} onChange={event => setNewPassword(event.target.value)} placeholder="Enter new password (8+ characters)" autoComplete="new-password" minLength={8} className="input-dark placeholder:text-slate-500" />
                    </div>
                    <button type="button" onClick={handleUpdatePassword} disabled={passwordChangeLoading} className="px-6 py-2.5 bg-white/[0.06] hover:bg-white/[0.1] text-gray-300 border border-white/[0.1] rounded-xl text-sm font-medium disabled:opacity-60">
                      {passwordChangeLoading ? 'Sending code…' : 'Update Password'}
                    </button>
                  </>
                ) : (
                  <div className="space-y-3 rounded-xl border border-violet-400/20 bg-violet-500/5 p-4">
                    <p className="text-sm text-violet-200">Enter the one-time code sent to {userEmail}. Password will change only after the code is verified.</p>
                    <input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={passwordOtp} onChange={event => setPasswordOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Six-digit code" className="input-dark text-center tracking-[0.4em]" />
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={handleConfirmPasswordChange} disabled={passwordChangeLoading || passwordOtp.length !== 6} className="px-4 py-2 rounded-lg border border-violet-400/30 text-violet-200 disabled:opacity-60">
                        {passwordChangeLoading ? 'Verifying…' : 'Verify code & change password'}
                      </button>
                      <button type="button" onClick={() => { setPasswordChangePending(false); setPasswordOtp('') }} className="px-4 py-2 text-sm text-gray-400 underline">Cancel</button>
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-white/[0.08]">
                  <div className="flex items-center justify-between gap-4 py-2">
                    <div>
                      <p className="font-medium text-white">Two-Factor Authentication</p>
                      <p className="text-sm text-gray-500 mt-0.5">Enabled — every password sign-in also needs an email code.</p>
                    </div>
                    <button
                      type="button"
                      disabled
                      aria-label="Two-factor authentication is always on"
                      className="px-4 py-2 rounded-lg text-sm font-medium border bg-emerald-500/15 text-emerald-300 border-emerald-500/30 opacity-90"
                    >
                      Always On
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div className="space-y-6">
            <section className="bg-gradient-to-br from-cyan-500/[0.1] to-violet-500/[0.05] border border-amber-400/20 rounded-2xl p-6">
              <h3 className="font-semibold text-white mb-4">Current Plan</h3>
              <div className="text-center py-4">
                <p className="text-3xl font-bold text-white">Free</p>
                <p className="text-sm text-gray-400 mt-1">Upgrade anytime</p>
              </div>
              <Link
                href="/pricing"
                className="block w-full px-4 py-2.5 bg-white/[0.06] hover:bg-white/[0.1] text-center text-gray-300 border border-white/[0.1] rounded-xl text-sm font-medium"
              >
                Upgrade Plan →
              </Link>
            </section>

            <section className="liquid-panel rounded-2xl p-6">
              <h3 className="font-semibold text-white mb-4">Account Info</h3>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Member Since</span>
                  <span className="text-white">2026</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Status</span>
                  <span className="text-green-400">Active</span>
                </div>
              </div>
            </section>

            {isLoggedIn && (
            <section className="bg-[#0f172a]/60 border border-red-500/20 rounded-2xl p-6">
              <h3 className="font-semibold text-red-400 mb-4">Danger Zone</h3>
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setShowDeactivateModal(true)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-yellow-400 hover:bg-yellow-500/10 border border-yellow-500/20 rounded-xl text-sm font-medium"
                >
                  <UserX className="w-4 h-4" />
                  Deactivate Account
                </button>
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-red-400 hover:bg-red-500/10 border border-red-500/20 rounded-xl text-sm font-medium"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Account
                </button>
              </div>
            </section>
            )}
          </div>
        </div>
      </main>

      {showDeactivateModal && (
        <ConfirmationModal
          onClose={() => setShowDeactivateModal(false)}
          onConfirm={handleDeactivateAccount}
          title="Deactivate Account?"
          message="Your account will be temporarily disabled. You can sign in again later."
          confirmText="Yes, Deactivate"
          isLoading={isDeactivating}
          variant="warning"
        />
      )}
      {showDeleteModal && (
        <ConfirmationModal
          onClose={() => setShowDeleteModal(false)}
          onConfirm={handleDeleteAccount}
          title="Delete Account Permanently?"
          message="This cannot be undone. All local data on this device will be removed."
          confirmText="Yes, Delete Forever"
          isLoading={isDeleting}
          variant="danger"
        />
      )}
    </div>
  )
}

function ConfirmationModal({
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  isLoading,
  variant = 'danger',
}: {
  onClose: () => void
  onConfirm: () => void
  title: string
  message: string
  confirmText: string
  isLoading: boolean
  variant?: 'danger' | 'warning'
}) {
  const isDanger = variant === 'danger'
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <button type="button" className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} aria-label="Close" />
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#1a1a2e] p-6">
        <button type="button" onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white">
          <X className="w-5 h-5" />
        </button>
        <h3 className="text-xl font-bold text-white text-center mb-2">{title}</h3>
        <p className="text-gray-400 text-center text-sm mb-6">{message}</p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="flex-1 px-4 py-2.5 bg-white/[0.06] text-gray-300 border border-white/10 rounded-xl text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-white ${
              isDanger ? 'bg-red-600 hover:bg-red-700' : 'bg-yellow-600 hover:bg-yellow-700'
            }`}
          >
            {isLoading ? 'Processing…' : confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}
