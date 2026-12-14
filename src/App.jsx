import { useEffect, useRef, useState } from 'react'
import WeatherBackground from './components/WeatherBackground'

import HumidityIcon from './assets/humidity.png'
import WindIcon from './assets/Wind.png'
import VisibilityIcon from './assets/visibility.png'
import SunriseIcon from './assets/Sunrise.png'
import SunsetIcon from './assets/Sunset.png'

const API_KEY = import.meta.env.VITE_OPENWEATHER_API_KEY
const WEATHER_URL = 'https://api.openweathermap.org/data/2.5/weather'
const GEO_URL = 'https://api.openweathermap.org/geo/1.0/direct'

const formatPlace = (p) => `${p.name}, ${p.country}${p.state ? `, ${p.state}` : ''}`

const toUnit = (celsius, unit) =>
  (unit === 'C' ? celsius : (celsius * 9) / 5 + 32).toFixed(1)

const formatDateTime = (unixSeconds, tzOffsetSeconds) =>
  new Date((unixSeconds + tzOffsetSeconds) * 1000).toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  })

const humidityLevel = (h) => (h < 30 ? 'Low' : h < 60 ? 'Moderate' : 'High')

const windDirection = (deg = 0) =>
  ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8]

const Stat = ({ icon, label, value }) => (
  <div className='flex flex-col items-center'>
    <img src={icon} alt={label} className='w-8 h-8 object-contain mb-1' />
    <p className='font-semibold text-sm'>{label}</p>
    <p className='text-xs opacity-90'>{value}</p>
  </div>
)

const App = () => {
  const [weather, setWeather] = useState(null)
  const [city, setCity] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [unit, setUnit] = useState('C')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const suggestTimer = useRef(null)
  const suggestController = useRef(null)

  const cancelSuggestions = () => {
    clearTimeout(suggestTimer.current)
    suggestController.current?.abort()
  }

  useEffect(() => cancelSuggestions, [])

  const handleCityChange = (e) => {
    const value = e.target.value
    setCity(value)
    setError('')
    cancelSuggestions()

    const query = value.trim()
    if (query.length < 3) {
      setSuggestions([])
      return
    }
    suggestTimer.current = setTimeout(async () => {
      const controller = new AbortController()
      suggestController.current = controller
      try {
        const res = await fetch(
          `${GEO_URL}?q=${encodeURIComponent(query)}&limit=5&appid=${API_KEY}`,
          { signal: controller.signal }
        )
        if (!res.ok) throw new Error()
        setSuggestions(await res.json())
      } catch (err) {
        if (err.name !== 'AbortError') setSuggestions([])
      }
    }, 400)
  }

  const fetchWeatherData = async (url, displayName) => {
    cancelSuggestions()
    setLoading(true)
    setError('')
    setSuggestions([])
    try {
      const res = await fetch(url)
      const data = await res.json()
      if (!res.ok) {
        throw new Error(
          res.status === 404
            ? 'City not found. Please check the spelling and try again.'
            : res.status === 401
              ? 'Invalid API key. Check VITE_OPENWEATHER_API_KEY in .env.local.'
              : data.message || 'Something went wrong. Please try again.'
        )
      }
      setWeather(data)
      setCity(displayName || data.name)
    } catch (err) {
      setError(err.message || 'Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = async (e) => {
    e.preventDefault()
    if (!city.trim()) return setError('Please enter a valid city name.')
    await fetchWeatherData(
      `${WEATHER_URL}?q=${encodeURIComponent(city.trim())}&appid=${API_KEY}&units=metric`
    )
  }

  const handleSuggestion = (s) =>
    fetchWeatherData(
      `${WEATHER_URL}?lat=${s.lat}&lon=${s.lon}&appid=${API_KEY}&units=metric`,
      formatPlace(s)
    )

  const resetSearch = () => {
    setWeather(null)
    setCity('')
    setError('')
  }

  const getWeatherCondition = () =>
    weather && {
      main: weather.weather[0].main,
      isDay: weather.dt > weather.sys.sunrise && weather.dt < weather.sys.sunset,
    }

  const stats = weather && [
    {
      icon: HumidityIcon,
      label: 'Humidity',
      value: `${weather.main.humidity}% (${humidityLevel(weather.main.humidity)})`,
    },
    {
      icon: WindIcon,
      label: 'Wind',
      value: `${
        unit === 'C'
          ? `${weather.wind.speed.toFixed(2)} m/s`
          : `${(weather.wind.speed * 2.237).toFixed(2)} mph`
      } (${windDirection(weather.wind.deg)})`,
    },
    {
      icon: VisibilityIcon,
      label: 'Visibility',
      value:
        weather.visibility != null
          ? `${(weather.visibility / 1000).toFixed(1)} km`
          : 'N/A',
    },
  ]

  const sunTimes = weather && [
    {
      icon: SunriseIcon,
      label: 'Sunrise',
      value: formatDateTime(weather.sys.sunrise, weather.timezone),
    },
    {
      icon: SunsetIcon,
      label: 'Sunset',
      value: formatDateTime(weather.sys.sunset, weather.timezone),
    },
  ]

  return (
    <div className='min-h-screen'>
      <WeatherBackground condition={getWeatherCondition()} />

      <div className='flex items-center justify-center p-6 min-h-screen'>
        <div className='bg-white/10 backdrop-filter backdrop-blur-md rounded-xl shadow-2xl p-6 max-w-sm text-white w-full border border-white/30 relative z-10'>
          <h1 className='text-4xl font-extrabold text-center mb-6'>Weather App</h1>

          {!weather ? (
            <form onSubmit={handleSearch} className='flex flex-col relative'>
              <input
                value={city}
                onChange={handleCityChange}
                placeholder='Enter City or Country (min 3 letters)'
                autoComplete='off'
                className='mb-4 p-3 rounded border border-white bg-transparent text-white placeholder-white focus:outline-none focus:border-blue-300 transition duration-300'
              />
              {suggestions.length > 0 && (
                <div className='absolute top-12 left-0 right-0 bg-black/60 backdrop-blur-md shadow-md rounded z-20 overflow-hidden'>
                  {suggestions.map((s) => (
                    <button
                      type='button'
                      key={`${s.lat}-${s.lon}`}
                      onClick={() => handleSuggestion(s)}
                      className='block hover:bg-blue-700 bg-transparent px-4 py-2 text-sm text-left w-full transition-colors'
                    >
                      {formatPlace(s)}
                    </button>
                  ))}
                </div>
              )}
              <button
                type='submit'
                disabled={loading}
                className='bg-purple-700 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold py-2 px-4 rounded transition-colors'
              >
                {loading ? 'Loading…' : 'Get Weather'}
              </button>
              {error && <p className='text-red-300 text-center mt-4'>{error}</p>}
            </form>
          ) : (
            <div className='text-center transition-opacity duration-500'>
              <button
                onClick={resetSearch}
                className='mb-4 bg-purple-900 hover:bg-blue-700 text-white font-semibold py-1 px-3 rounded transition-colors'
              >
                New Search
              </button>

              <div className='flex justify-between items-center'>
                <h2 className='text-3xl font-bold'>{weather.name}</h2>
                <button
                  onClick={() => setUnit((u) => (u === 'C' ? 'F' : 'C'))}
                  className='bg-blue-700 hover:bg-blue-800 text-white font-semibold py-1 px-3 rounded transition-colors'
                >
                  &deg;{unit}
                </button>
              </div>

              <img
                src={`https://openweathermap.org/img/wn/${weather.weather[0].icon}@2x.png`}
                alt={weather.weather[0].description}
                className='mx-auto mt-4 w-24 h-24'
              />
              <p className='text-4xl'>
                {toUnit(weather.main.temp, unit)} &deg;{unit}
              </p>
              <p className='text-sm opacity-90 mt-1'>{weather.weather[0].main}</p>

              <div className='grid grid-cols-3 gap-4 mt-8'>
                {stats.map((s) => (
                  <Stat key={s.label} {...s} />
                ))}
              </div>

              <div className='grid grid-cols-2 gap-4 mt-8'>
                {sunTimes.map((s) => (
                  <Stat key={s.label} {...s} />
                ))}
              </div>

              <div className='mt-8 text-sm'>
                <p>
                  <span className='font-semibold'>Feels Like:</span>{' '}
                  {toUnit(weather.main.feels_like, unit)} &deg;{unit}
                </p>
                <p>
                  <span className='font-semibold'>Pressure:</span>{' '}
                  {weather.main.pressure} hPa
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default App
