/**
 * 🔐 AuthModal — Ported from frontend Register.jsx + Login.jsx
 * Full registration form with: username, email, secretKey, password, confirmPassword,
 * password strength indicator, and terms checkbox — exactly matching the frontend.
 */

import React, { useState, useMemo } from 'react'
import {
  X, LogIn, Loader2, Sparkles, User, Lock, Mail, MonitorPlay, ArrowRight,
  Eye, EyeOff, UserPlus, Key, Shield, AlertCircle, Github, Chrome
} from 'lucide-react'
import { useAuthStore } from '../../stores/authStore'
import { useUIStore } from '../../stores/uiStore'
import { showToast } from '../../utils/toast'

export function AuthModal() {
  const { login, register, isLoading, error, clearError, setDemoMode, isAuthenticated } = useAuthStore()
  const { authModalOpen, setAuthModalOpen } = useUIStore()
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login')

  // Pre-fill last used username for convenience
  const lastUsername = (() => { try { return localStorage.getItem('awms-last-username') || '' } catch { return '' } })()

  // ── Login state ──
  const [loginUsername, setLoginUsername] = useState(lastUsername)
  const [loginPassword, setLoginPassword] = useState('')

  // ── Register state (matching frontend Register.jsx) ──
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    secretKey: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [formError, setFormError] = useState('')

  if (!authModalOpen) return null

  // Modal is non-dismissible when user is not authenticated
  const canDismiss = isAuthenticated

  const handleClose = () => {
    if (!canDismiss) return  // prevent closing without auth
    setAuthModalOpen(false)
    clearError()
    setFormError('')
  }

  const switchTab = (tab: 'login' | 'register') => {
    setActiveTab(tab)
    clearError()
    setFormError('')
  }

  // ── Password Strength (from frontend) ──
  const getPasswordStrength = (password: string): number => {
    let strength = 0
    if (password.length >= 8) strength++
    if (/[A-Z]/.test(password)) strength++
    if (/[0-9]/.test(password)) strength++
    if (/[^A-Za-z0-9]/.test(password)) strength++
    return strength
  }

  const passwordStrength = getPasswordStrength(formData.password)
  const strengthColors = ['#ef4444', '#eab308', '#3b82f6', '#22c55e']
  const strengthLabels = ['Weak', 'Fair', 'Good', 'Strong']

  // ── Register field handler ──
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    if (formError) setFormError('')
  }

  // ── Validation (from frontend) ──
  const validateForm = (): boolean => {
    if (!formData.username.trim()) { setFormError('Username is required'); return false }
    if (formData.username.length < 3) { setFormError('Username must be at least 3 characters'); return false }
    if (!/^[a-zA-Z0-9_]+$/.test(formData.username)) { setFormError('Username can only contain letters, numbers, and underscores'); return false }
    if (!formData.email.trim()) { setFormError('Email is required'); return false }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) { setFormError('Please enter a valid email'); return false }
    if (!formData.password) { setFormError('Password is required'); return false }
    if (formData.password.length < 8) { setFormError('Password must be at least 8 characters'); return false }
    if (formData.password !== formData.confirmPassword) { setFormError('Passwords do not match'); return false }
    if (!formData.secretKey.trim()) { setFormError('Registration secret key is required'); return false }
    if (!acceptedTerms) { setFormError('Please accept the terms and conditions'); return false }
    return true
  }

  // ── Login ──
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    const success = await login(loginUsername, loginPassword)
    if (success) handleClose()
  }

  // ── Register (matching frontend flow: register → auto-login) ──
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError('')
    if (!validateForm()) return

    const registerData = {
      username: formData.username.toLowerCase(),
      email: formData.email.toLowerCase(),
      password: formData.password,
      secret_key: formData.secretKey,
    }

    const success = await register(registerData)
    if (success) {
      // Auto-login after registration (like frontend)
      const loginSuccess = await login(formData.username.toLowerCase(), formData.password)
      if (loginSuccess) {
        handleClose()
        showToast('Welcome to Content Recommendation AI! 🚀', 'success')
      } else {
        switchTab('login')
        setLoginUsername(formData.username)
        showToast('Registration successful. Please sign in.', 'success')
      }
    }
  }

  // ── Demo mode ──
  const handleDemoLogin = () => {
    setDemoMode(true)
    setAuthModalOpen(false)
    clearError()
    showToast('Welcome to Demo Mode! 🎭 — No backend required', 'success')
  }

  const displayError = formError || error

  // ── Confirm password border color logic ──
  const getConfirmBorderColor = (): string => {
    if (!formData.confirmPassword) return '#334155'
    if (formData.password !== formData.confirmPassword) return 'rgba(239, 68, 68, 0.5)'
    return 'rgba(34, 197, 94, 0.5)'
  }

  return (
    <div style={overlayStyle}>
      <div style={modalWrapperStyle}>

        {/* Logo Header */}
        <div style={headerSectionStyle}>
          <div style={logoBoxStyle}>
            {activeTab === 'login' ? <Sparkles size={24} color="white" /> : <UserPlus size={24} color="white" />}
          </div>
          <h1 style={titleStyle}>{activeTab === 'login' ? 'Content Recommendation AI' : 'Create Account'}</h1>
          <p style={subtitleStyle}>
            {activeTab === 'login' ? 'Sign in to continue to Content Recommendation AI' : 'Join Content Recommendation AI and start building'}
          </p>
        </div>

        {/* Modal Card */}
        <div style={modalStyle}>

          {/* Demo Mode Banner */}
          <div style={demoBannerStyle}>
            <div style={demoBannerInnerStyle}>
              <div style={demoIconStyle}>
                <MonitorPlay size={20} color="#a5b4fc" />
              </div>
              <div style={{ flex: 1 }}>
                <h3 style={demoTitleStyle}>Try Demo Mode</h3>
                <p style={demoDescStyle}>Skip {activeTab === 'login' ? 'login' : 'registration'} and explore with sample data.</p>
                <button onClick={handleDemoLogin} style={demoBtnStyle}>
                  <Sparkles size={14} /> Enter Demo Mode
                </button>
              </div>
            </div>
          </div>

          <div style={dividerStyle}>
            <div style={dividerLineStyle} />
            <span style={dividerTextStyle}>
              {activeTab === 'login' ? 'Or sign in with credentials' : 'Or register with email'}
            </span>
          </div>

          {/* Error */}
          {displayError && (
            <div style={errorBannerStyle}>
              <AlertCircle size={14} style={{ flexShrink: 0 }} />
              <span style={{ flex: 1 }}>{displayError}</span>
              <button onClick={() => { setFormError(''); clearError() }} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', flexShrink: 0, padding: 0 }}>
                <X size={14} />
              </button>
            </div>
          )}

          {/* ═══ LOGIN FORM ═══ */}
          {activeTab === 'login' && (
            <form onSubmit={handleLogin} style={formStyle}>
              <div style={fieldStyle}>
                <label style={labelStyle}>Username</label>
                <div style={{ position: 'relative' }}>
                  <User size={15} color="#64748b" style={inputIconStyle} />
                  <input
                    type="text" required value={loginUsername} onChange={e => setLoginUsername(e.target.value)}
                    style={inputStyle} placeholder="johndoe" disabled={isLoading}
                  />
                </div>
              </div>

              <div style={fieldStyle}>
                <label style={labelStyle}>Password</label>
                <div style={{ position: 'relative' }}>
                  <Lock size={15} color="#64748b" style={inputIconStyle} />
                  <input
                    type="password" required value={loginPassword} onChange={e => setLoginPassword(e.target.value)}
                    style={inputStyle} placeholder="••••••••" disabled={isLoading}
                  />
                </div>
              </div>

              <button type="submit" disabled={isLoading} style={submitBtnStyle}>
                {isLoading ? <Loader2 size={16} className="animate-spin" /> : (
                  <>Sign In <ArrowRight size={16} /></>
                )}
              </button>

              <div style={switchTextStyle}>
                Don't have an account?{' '}
                <button type="button" onClick={() => switchTab('register')} style={switchLinkStyle}>Create one</button>
              </div>
            </form>
          )}

          {/* ═══ REGISTER FORM (matching frontend Register.jsx exactly) ═══ */}
          {activeTab === 'register' && (
            <form onSubmit={handleRegister} style={formStyle}>

              {/* Username */}
              <div style={fieldStyle}>
                <label style={labelStyle}>Username <span style={{ color: '#f87171' }}>*</span></label>
                <div style={{ position: 'relative' }}>
                  <User size={15} color="#64748b" style={inputIconStyle} />
                  <input
                    type="text" name="username" value={formData.username} onChange={handleChange}
                    placeholder="johndoe" style={inputStyle} required disabled={isLoading} minLength={3}
                  />
                </div>
              </div>

              {/* Email */}
              <div style={fieldStyle}>
                <label style={labelStyle}>Email Address <span style={{ color: '#f87171' }}>*</span></label>
                <div style={{ position: 'relative' }}>
                  <Mail size={15} color="#64748b" style={inputIconStyle} />
                  <input
                    type="email" name="email" value={formData.email} onChange={handleChange}
                    placeholder="you@example.com" style={inputStyle} required disabled={isLoading}
                  />
                </div>
              </div>

              {/* Secret Key */}
              <div style={fieldStyle}>
                <label style={labelStyle}>Secret Key <span style={{ color: '#f87171' }}>*</span></label>
                <div style={{ position: 'relative' }}>
                  <Key size={15} color="#64748b" style={inputIconStyle} />
                  <input
                    type="text" name="secretKey" value={formData.secretKey} onChange={handleChange}
                    placeholder="Registration key" style={inputStyle} required disabled={isLoading}
                  />
                </div>
              </div>

              {/* Passwords Row */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {/* Password */}
                <div style={fieldStyle}>
                  <label style={labelStyle}>Password <span style={{ color: '#f87171' }}>*</span></label>
                  <div style={{ position: 'relative' }}>
                    <Lock size={15} color="#64748b" style={inputIconStyle} />
                    <input
                      type={showPassword ? 'text' : 'password'} name="password" value={formData.password}
                      onChange={handleChange} placeholder="••••••••"
                      style={{ ...inputStyle, paddingRight: 34 }} required disabled={isLoading} minLength={8}
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                      style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: 0 }}>
                      {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div style={fieldStyle}>
                  <label style={labelStyle}>Confirm <span style={{ color: '#f87171' }}>*</span></label>
                  <div style={{ position: 'relative' }}>
                    <Shield size={15} color="#64748b" style={inputIconStyle} />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'} name="confirmPassword"
                      value={formData.confirmPassword} onChange={handleChange} placeholder="••••••••"
                      style={{ ...inputStyle, borderColor: getConfirmBorderColor() }}
                      required disabled={isLoading}
                    />
                  </div>
                </div>
              </div>

              {/* Password Strength Indicator */}
              {formData.password && (
                <div>
                  <div style={{ display: 'flex', gap: 3, marginBottom: 4 }}>
                    {[1, 2, 3, 4].map(level => (
                      <div key={level} style={{
                        height: 3, flex: 1, borderRadius: 3,
                        background: level <= passwordStrength ? strengthColors[passwordStrength - 1] : '#334155',
                        transition: 'background 0.3s',
                      }} />
                    ))}
                  </div>
                  <div style={{ fontSize: 10, color: passwordStrength >= 3 ? '#22c55e' : passwordStrength >= 2 ? '#3b82f6' : '#eab308', textAlign: 'right' }}>
                    {strengthLabels[passwordStrength - 1] || ''}
                  </div>
                </div>
              )}

              {/* Terms */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, paddingTop: 4 }}>
                <input
                  type="checkbox" id="terms-ide" checked={acceptedTerms}
                  onChange={e => setAcceptedTerms(e.target.checked)}
                  disabled={isLoading}
                  style={{ marginTop: 2, accentColor: '#6366f1', cursor: 'pointer' }}
                />
                <label htmlFor="terms-ide" style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.4, cursor: 'pointer' }}>
                  I agree to the{' '}
                  <button type="button" onClick={() => showToast('Terms coming soon!', 'info')} style={{ background: 'none', border: 'none', color: '#818cf8', cursor: 'pointer', padding: 0, textDecoration: 'underline', fontSize: 11 }}>Terms</button>
                  {' '}and{' '}
                  <button type="button" onClick={() => showToast('Privacy Policy coming soon!', 'info')} style={{ background: 'none', border: 'none', color: '#818cf8', cursor: 'pointer', padding: 0, textDecoration: 'underline', fontSize: 11 }}>Privacy Policy</button>
                </label>
              </div>

              {/* Submit */}
              <button type="submit" disabled={isLoading} style={submitBtnStyle}>
                {isLoading ? <Loader2 size={16} className="animate-spin" /> : (
                  <>Create Account <ArrowRight size={16} /></>
                )}
              </button>

              {/* Social Registration */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8 }}>
                <button type="button" disabled={isLoading} onClick={() => showToast('GitHub registration coming soon!', 'info')} style={socialBtnStyle}>
                  <Github size={14} /> <span>GitHub</span>
                </button>
                <button type="button" disabled={isLoading} onClick={() => showToast('Google registration coming soon!', 'info')} style={socialBtnStyle}>
                  <Chrome size={14} /> <span>Google</span>
                </button>
              </div>

              <div style={switchTextStyle}>
                Already have an account?{' '}
                <button type="button" onClick={() => switchTab('login')} style={switchLinkStyle}>Sign in</button>
              </div>
            </form>
          )}
        </div>

        {/* Close Button — only shown when already authenticated */}
        {canDismiss && (
          <button style={closeBtnStyle} onClick={handleClose}>
            <X size={20} />
          </button>
        )}

      </div>
    </div>
  )
}

// ─── Styles matching frontend Tailwind glassmorphism ──────────

const overlayStyle: React.CSSProperties = {
  position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
  backgroundColor: 'rgba(15, 23, 42, 0.75)',
  backdropFilter: 'blur(8px)',
  zIndex: 1000,
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  fontFamily: 'Inter, system-ui, sans-serif',
  overflowY: 'auto', padding: '24px 0',
}

const modalWrapperStyle: React.CSSProperties = {
  width: '100%', maxWidth: 440,
  position: 'relative',
  display: 'flex', flexDirection: 'column', gap: 20,
  animation: 'slideUp 0.3s ease-out forwards',
  margin: 'auto', padding: '0 16px',
}

const headerSectionStyle: React.CSSProperties = {
  display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'
}

const logoBoxStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  width: 52, height: 52,
  borderRadius: 14,
  background: 'linear-gradient(to bottom right, #6366f1, #9333ea)',
  boxShadow: '0 10px 15px -3px rgba(99, 102, 241, 0.25)',
  marginBottom: 12
}

const titleStyle: React.CSSProperties = {
  fontSize: 22, fontWeight: 700, color: 'white', margin: '0 0 4px 0'
}

const subtitleStyle: React.CSSProperties = {
  fontSize: 13, color: '#94a3b8', margin: 0
}

const modalStyle: React.CSSProperties = {
  backgroundColor: 'rgba(30, 41, 59, 0.5)',
  backdropFilter: 'blur(16px)',
  borderRadius: 16,
  border: '1px solid rgba(51, 65, 85, 0.8)',
  boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
  overflow: 'hidden'
}

const demoBannerStyle: React.CSSProperties = {
  padding: '16px', borderBottom: '1px solid rgba(51, 65, 85, 0.5)'
}

const demoBannerInnerStyle: React.CSSProperties = {
  display: 'flex', gap: 12, padding: 14, borderRadius: 12,
  background: 'linear-gradient(to bottom right, rgba(99, 102, 241, 0.15), rgba(168, 85, 247, 0.15))',
  border: '1px solid rgba(99, 102, 241, 0.2)'
}

const demoIconStyle: React.CSSProperties = {
  padding: 8, borderRadius: 10, background: 'rgba(99, 102, 241, 0.2)',
  boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.1)', flexShrink: 0, alignSelf: 'flex-start'
}

const demoTitleStyle: React.CSSProperties = {
  fontSize: 13, fontWeight: 600, color: 'white', margin: '0 0 2px 0'
}

const demoDescStyle: React.CSSProperties = {
  fontSize: 11, color: '#cbd5e1', margin: '0 0 10px 0', lineHeight: 1.4
}

const demoBtnStyle: React.CSSProperties = {
  width: '100%', padding: '7px 14px', borderRadius: 8,
  background: 'linear-gradient(to right, #4f46e5, #9333ea)',
  color: 'white', fontSize: 12, fontWeight: 600,
  border: 'none', cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
  boxShadow: '0 4px 6px -1px rgba(99, 102, 241, 0.25)',
  transition: 'transform 0.1s'
}

const dividerStyle: React.CSSProperties = {
  position: 'relative', padding: '14px 20px', textAlign: 'center'
}

const dividerLineStyle: React.CSSProperties = {
  position: 'absolute', top: '50%', left: 20, right: 20,
  height: 1, backgroundColor: '#334155'
}

const dividerTextStyle: React.CSSProperties = {
  position: 'relative', background: '#172236', padding: '0 12px',
  color: '#64748b', fontSize: 11, borderRadius: 4, textTransform: 'uppercase', letterSpacing: 0.5
}

const formStyle: React.CSSProperties = {
  padding: '0 20px 20px 20px',
  display: 'flex', flexDirection: 'column', gap: 12
}

const fieldStyle: React.CSSProperties = {
  display: 'flex', flexDirection: 'column', gap: 5
}

const labelStyle: React.CSSProperties = {
  fontSize: 11, fontWeight: 500, color: '#cbd5e1'
}

const inputIconStyle: React.CSSProperties = {
  position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)'
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '9px 12px 9px 36px',
  backgroundColor: 'rgba(15, 23, 42, 0.5)',
  border: '1px solid #334155',
  borderRadius: 8,
  color: 'white',
  fontSize: 13,
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.15s, box-shadow 0.15s',
  fontFamily: 'inherit',
}

const submitBtnStyle: React.CSSProperties = {
  marginTop: 6, padding: '10px',
  background: 'linear-gradient(to right, #4f46e5, #9333ea)',
  color: 'white',
  border: 'none',
  borderRadius: 8,
  fontSize: 13, fontWeight: 500,
  cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  boxShadow: '0 10px 15px -3px rgba(99, 102, 241, 0.25)',
  transition: 'opacity 0.2s, transform 0.1s'
}

const errorBannerStyle: React.CSSProperties = {
  margin: '0 20px', padding: '10px 12px',
  backgroundColor: 'rgba(239, 68, 68, 0.1)',
  color: '#f87171', borderRadius: 10, fontSize: 12,
  border: '1px solid rgba(239, 68, 68, 0.2)',
  display: 'flex', alignItems: 'center', gap: 8,
}

const switchTextStyle: React.CSSProperties = {
  textAlign: 'center', fontSize: 13, color: '#94a3b8', marginTop: 6
}

const switchLinkStyle: React.CSSProperties = {
  background: 'none', border: 'none', color: '#818cf8', cursor: 'pointer',
  fontWeight: 500, padding: 0, fontSize: 13, textDecoration: 'underline',
}

const socialBtnStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
  padding: '7px', background: 'rgba(15, 23, 42, 0.5)',
  border: '1px solid #334155', borderRadius: 8,
  color: '#cbd5e1', cursor: 'pointer', fontSize: 12, fontFamily: 'inherit',
  transition: 'background 0.15s, color 0.15s',
}

const closeBtnStyle: React.CSSProperties = {
  position: 'absolute', top: 0, right: -40,
  background: 'none', border: 'none', color: '#cbd5e1', cursor: 'pointer',
  padding: 8, borderRadius: '50%', backgroundColor: 'rgba(30, 41, 59, 0.5)'
}
