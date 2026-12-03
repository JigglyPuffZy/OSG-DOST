import { lazy, Suspense, useEffect, useState } from "react"
import { ArrowRight, CalendarCheck, Eye, EyeOff, FolderOpen, Lock, Mail, ShieldCheck } from "lucide-react"
import { supabase, isSupabaseConfigured } from "../lib/supabase"
import { DEFAULT_LOGIN_EMAIL, tryLocalLogin } from "../utils/auth"
import DostLogo from "./ui/DostLogo"
import LanguageToggle from "./ui/LanguageToggle"
import { useLanguage } from "../i18n/LanguageContext"

// three.js loads in the background so the sign-in form appears instantly.
const CaseScales3D = lazy(() => import("./three/CaseScales3D"))

// Decorative case files on the scales (no real case data is shown before sign-in).
const HERO_STATUSES = ["Ongoing", "Pending", "Closed", "Ongoing", "Pending", "Closed"]
const HERO_NODES = Array.from({ length: 22 }, (_, i) => ({
  id: `hero-${i}`,
  status: HERO_STATUSES[i % HERO_STATUSES.length],
  label: "",
}))

const FEATURES = [
  { icon: FolderOpen, key: "login.feature1Title" },
  { icon: CalendarCheck, key: "login.feature2Title" },
  { icon: ShieldCheck, key: "login.feature3Title" },
]

function useIsDesktop() {
  const query = "(min-width: 1024px)"
  const [desktop, setDesktop] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setDesktop(media.matches)
    media.addEventListener("change", update)
    return () => media.removeEventListener("change", update)
  }, [])
  return desktop
}

export default function LoginPage({ onLocalLogin }) {
  const { t } = useLanguage()
  const desktop = useIsDesktop()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError("")

    const trimmedEmail = email.trim()
    if (!trimmedEmail || !password) {
      setError(t("auth.enterCredentials"))
      return
    }

    setLoading(true)

    if (isSupabaseConfigured && supabase) {
      let signInError = null
      try {
        const result = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        })
        signInError = result.error
      } catch {
        signInError = { message: "Failed to fetch" }
      }
      setLoading(false)
      if (signInError) {
        const message = String(signInError.message || "")
        if (/failed to fetch|network|fetch/i.test(message)) setError(t("auth.networkError"))
        else if (/invalid login credentials/i.test(message)) setError(t("auth.invalidCredentials"))
        else setError(message)
      }
      return
    }

    const user = tryLocalLogin(trimmedEmail, password)
    setLoading(false)
    if (user) onLocalLogin?.(user)
    else setError(t("auth.invalidCredentials"))
  }

  return (
    <div className="login-stage relative min-h-screen overflow-hidden text-white">
      {/* Atmosphere */}
      <div className="login-aurora login-aurora-a" aria-hidden="true" />
      <div className="login-aurora login-aurora-b" aria-hidden="true" />
      <div className="login-grid" aria-hidden="true" />

      {/* Full-screen 3D scales of justice */}
      <Suspense fallback={null}>
        <CaseScales3D
          nodes={HERO_NODES}
          ambient
          offset={desktop ? [-2.5, -2.0] : [0, -0.3]}
          distance={desktop ? 15.8 : 11.5}
          className="absolute inset-x-0 top-16 z-0 h-[250px] lg:inset-0 lg:h-auto"
        />
      </Suspense>

      <div className="relative z-10 flex min-h-screen flex-col px-5 py-5 sm:px-8 lg:px-12 lg:py-8">
        {/* Top bar */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white p-1.5 shadow-lg shadow-cyan-500/30">
              <DostLogo className="h-9 w-9" />
            </div>
            <div className="leading-tight">
              <p className="font-heading text-sm font-bold tracking-wide">OSG DOST</p>
              <p className="text-[11px] font-medium text-cyan-200/80">{t("app.taskForce")}</p>
            </div>
          </div>
          <LanguageToggle className="login-lang" />
        </header>

        {/* Room for the scales above the text on phones */}
        <div className="h-[230px] shrink-0 lg:hidden" aria-hidden="true" />

        <div className="flex flex-1 flex-col items-center justify-center gap-6 py-6 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-stretch lg:gap-12 lg:py-4">
          {/* Headline (scales sit beneath it on desktop) */}
          <section className="w-full max-w-xl self-start lg:flex lg:flex-col lg:justify-between lg:pt-6">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-100 ring-1 ring-white/15 backdrop-blur">
                <span className="login-live-dot" />
                {t("login.badge")}
              </span>
              <h1 className="login-headline mt-4 font-heading text-[2.1rem] font-extrabold leading-[1.05] sm:text-5xl lg:text-[3.4rem]">
                {t("login.headline")}
              </h1>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/65">{t("login.subheadline")}</p>
            </div>

            <ul className="mt-6 hidden flex-wrap gap-2.5 lg:flex">
              {FEATURES.map(({ icon: Icon, key }) => (
                <li
                  key={key}
                  className="flex items-center gap-2 rounded-full bg-white/[0.08] px-3.5 py-2 text-xs font-medium text-white/85 ring-1 ring-white/15 backdrop-blur"
                >
                  <Icon className="h-4 w-4 text-cyan-300" strokeWidth={1.75} />
                  {t(key)}
                </li>
              ))}
            </ul>
          </section>

          {/* Glass sign-in card */}
          <main className="w-full max-w-[420px] self-center">
            <div className="login-card-frame modal-enter">
              <div className="login-card">
                <h2 className="font-heading text-2xl font-bold">{t("login.welcome")}</h2>
                <p className="mt-1 text-sm text-white/60">{t("login.welcomeText")}</p>

                <form className="mt-7 space-y-5" onSubmit={handleSubmit} noValidate>
                  <div className="login-input-group">
                    <label htmlFor="login-email" className="login-label">
                      {t("auth.email")}
                    </label>
                    <div className="relative mt-1.5">
                      <Mail className="login-input-icon pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2" strokeWidth={1.75} />
                      <input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        autoFocus
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="glass-input"
                        placeholder={DEFAULT_LOGIN_EMAIL}
                      />
                    </div>
                  </div>

                  <div className="login-input-group">
                    <label htmlFor="login-password" className="login-label">
                      {t("auth.password")}
                    </label>
                    <div className="relative mt-1.5">
                      <Lock className="login-input-icon pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2" strokeWidth={1.75} />
                      <input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="glass-input"
                        style={{ paddingRight: "3rem" }}
                        placeholder={t("auth.passwordPlaceholder")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                        aria-label={showPassword ? t("login.hidePassword") : t("login.showPassword")}
                      >
                        {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
                      </button>
                    </div>
                  </div>

                  {error ? (
                    <div role="alert" className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-100 ring-1 ring-red-400/40">
                      {error}
                    </div>
                  ) : null}

                  <button type="submit" disabled={loading} className="login-submit">
                    {loading ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        {t("auth.signingIn")}
                      </>
                    ) : (
                      <>
                        {t("auth.signInButton")}
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>
                </form>

                <p className="mt-6 flex items-center justify-center gap-2 text-xs text-white/45">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300/80" strokeWidth={1.75} />
                  {t("auth.authorizedOnly")}
                </p>
              </div>
            </div>
          </main>
        </div>

        <footer className="text-center text-[11px] text-white/35 lg:text-left">{t("app.republic")}</footer>
      </div>
    </div>
  )
}
