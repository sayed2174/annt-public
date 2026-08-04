/**
 * 🕌 Prayer Times Widget — Fixed & Enhanced
 * Fixes: unmount-safe geolocation, stale-while-revalidate (8h), countdown timer.
 * New: Qibla direction display.
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { RefreshCw, MapPin, Navigation } from 'lucide-react'
import { useIslamicAIStore } from './islamicAIStore'
import { fetchPrayerTimesByCity, fetchPrayerTimesByCoords, fetchQiblaDirection, PRAYER_CALC_METHODS } from './islamicAIApi'

const PRAYER_NAMES = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const

function parsePrayerMins(t: string): number {
  const [h, m] = (t || '').replace(/\s*\(.*\)/, '').split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

function getNextPrayer(prayerTimes: Record<string, string>): { name: string; minsUntil: number } {
  const now = new Date()
  const currentMins = now.getHours() * 60 + now.getMinutes()
  for (const name of PRAYER_NAMES) {
    const mins = parsePrayerMins(prayerTimes[name])
    if (currentMins < mins) return { name, minsUntil: mins - currentMins }
  }
  // Wrap to next Fajr
  const fajrMins = parsePrayerMins(prayerTimes['Fajr'])
  return { name: 'Fajr', minsUntil: 24 * 60 - currentMins + fajrMins }
}

function formatCountdown(minsUntil: number): string {
  const h = Math.floor(minsUntil / 60)
  const m = minsUntil % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

export function PrayerTimesWidget() {
  const { prayerTimes, setPrayerTimes, prayerCity, setPrayerCity, prayerCalcMethod } = useIslamicAIStore()
  const [loading, setLoading]         = useState(false)
  const [cityInput, setCityInput]     = useState(prayerCity)
  const [nextPrayer, setNextPrayer]   = useState<{ name: string; minsUntil: number } | null>(null)
  const [countdown, setCountdown]     = useState('')
  const [qiblaDir, setQiblaDir]       = useState<number | null>(prayerTimes?.qiblaDirection || null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  // ── Countdown ticker ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!prayerTimes) return
    const timings = {
      Fajr:    prayerTimes.fajr,
      Dhuhr:   prayerTimes.dhuhr,
      Asr:     prayerTimes.asr,
      Maghrib: prayerTimes.maghrib,
      Isha:    prayerTimes.isha,
    }
    const tick = () => {
      if (!mountedRef.current) return
      const next = getNextPrayer(timings)
      setNextPrayer(next)
      setCountdown(formatCountdown(next.minsUntil))
    }
    tick()
    const id = setInterval(tick, 60_000)
    return () => clearInterval(id)
  }, [prayerTimes?.fajr]) // re-run whenever prayer times change

  // ── Store prayer times from API response ──────────────────────────────────
  const applyData = useCallback(async (data: any, cityName: string, lat?: number, lng?: number) => {
    if (!mountedRef.current) return
    const hijri = data.date.hijri
    let qibla = 0
    if (lat !== undefined && lng !== undefined) {
      qibla = (await fetchQiblaDirection(lat, lng)) ?? 0
    }
    if (!mountedRef.current) return
    const now = new Date().toISOString()
    setPrayerTimes({
      fajr:           data.timings.Fajr,
      sunrise:        data.timings.Sunrise,
      dhuhr:          data.timings.Dhuhr,
      asr:            data.timings.Asr,
      maghrib:        data.timings.Maghrib,
      isha:           data.timings.Isha,
      date:           data.date.readable,
      hijriDate:      `${hijri.date} ${hijri.month.en} ${hijri.year} AH`,
      city:           cityName,
      qiblaDirection: qibla,
      fetchedAt:      now,
    })
    setQiblaDir(qibla)
    setPrayerCity(cityName)
    setLoading(false)
  }, [setPrayerTimes, setPrayerCity])

  const fetchByGeo = useCallback(() => {
    setLoading(true)
    if (!navigator.geolocation) { setLoading(false); return }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const data = await fetchPrayerTimesByCoords(pos.coords.latitude, pos.coords.longitude, prayerCalcMethod)
        if (data && mountedRef.current)
          applyData(data, 'Current Location', pos.coords.latitude, pos.coords.longitude)
        else if (mountedRef.current) setLoading(false)
      },
      () => { if (mountedRef.current) setLoading(false) },
      { timeout: 10_000 }
    )
  }, [prayerCalcMethod, applyData])

  const fetchByCity = useCallback(async () => {
    const city = cityInput.trim()
    if (!city) { fetchByGeo(); return }
    setLoading(true)
    const data = await fetchPrayerTimesByCity(city, '', prayerCalcMethod)
    if (data && mountedRef.current) applyData(data, city)
    else if (mountedRef.current) setLoading(false)
  }, [cityInput, prayerCalcMethod, applyData, fetchByGeo])

  // ── Mount: fetch if missing or stale ─────────────────────────────────────
  useEffect(() => {
    if (!prayerTimes?.fetchedAt) {
      if (prayerCity && prayerCity !== 'Current Location') {
        setCityInput(prayerCity)
        fetchByCity()
      } else {
        fetchByGeo()
      }
      return
    }
    const ageMs = Date.now() - new Date(prayerTimes.fetchedAt).getTime()
    if (ageMs > 8 * 3600 * 1000) {
      if (prayerCity && prayerCity !== 'Current Location') fetchByCity()
      else fetchByGeo()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const cleanTime = (t: string) => t?.replace(/\s*\(.*\)/, '') || '—'

  return (
    <div className="prayer-widget">
      <div className="prayer-widget__header">
        <span className="prayer-widget__title">🕐 Prayer Times</span>
        {prayerTimes && <span className="prayer-widget__hijri">{prayerTimes.hijriDate}</span>}
      </div>

      {/* Countdown badge */}
      {nextPrayer && countdown && (
        <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
          <span style={{ background: 'var(--islamic-green-muted)', color: 'var(--islamic-green)', borderRadius: 10, padding: '2px 8px', fontWeight: 700 }}>
            {nextPrayer.name} in {countdown}
          </span>
        </div>
      )}

      {/* City input */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
        <input
          className="prayer-widget__city-input"
          style={{ flex: 1 }}
          placeholder="City (e.g. London, Makkah)"
          value={cityInput}
          onChange={e => setCityInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && fetchByCity()}
        />
        <button
          onClick={cityInput.trim() ? fetchByCity : fetchByGeo}
          disabled={loading}
          style={{ background: 'var(--islamic-green-muted)', border: '1px solid rgba(21,128,61,0.3)', borderRadius: 'var(--radius-sm)', padding: '4px 7px', cursor: 'pointer', display: 'flex', alignItems: 'center', color: 'var(--islamic-green)' }}
          title={cityInput.trim() ? 'Fetch by city' : 'Use location'}
        >
          {loading
            ? <RefreshCw size={11} style={{ animation: 'spin 1s linear infinite' }} />
            : cityInput.trim() ? <RefreshCw size={11} /> : <MapPin size={11} />}
        </button>
      </div>

      {prayerTimes ? (
        <>
          <div className="prayer-widget__times">
            {PRAYER_NAMES.map(name => {
              const time  = cleanTime(prayerTimes[name.toLowerCase() as keyof typeof prayerTimes] as string)
              const isNxt = nextPrayer?.name === name
              return (
                <div key={name} className={`prayer-item${isNxt ? ' prayer-item--next' : ''}`}>
                  <span className="prayer-item__name">{name}</span>
                  <span className="prayer-item__time">{time}</span>
                </div>
              )
            })}
          </div>

          {prayerTimes.city && (
            <div style={{ marginTop: 6, fontSize: 10, color: 'var(--text-tertiary)', textAlign: 'center' }}>
              📍 {prayerTimes.city} · {prayerTimes.date}
            </div>
          )}

          {/* Qibla direction */}
          {qiblaDir !== null && qiblaDir > 0 && (
            <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-secondary)', justifyContent: 'center' }}>
              <Navigation size={12} style={{ color: 'var(--islamic-gold)', transform: `rotate(${qiblaDir}deg)` }} />
              <span>Qibla: <strong style={{ color: 'var(--text-primary)' }}>{qiblaDir}°</strong></span>
            </div>
          )}
        </>
      ) : (
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', textAlign: 'center', padding: '8px 0' }}>
          {loading ? 'Fetching prayer times…' : 'Enter a city or enable location'}
        </div>
      )}
    </div>
  )
}
