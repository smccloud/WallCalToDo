import { useEffect, useState } from 'react';
import { useWebSocket } from './hooks/useWebSocket.js';
import { useViewSwap } from './hooks/useViewSwap.js';
import CalendarHeader from './components/CalendarHeader.jsx';
import CalendarView from './components/CalendarView.jsx';
import DayAgenda from './components/DayAgenda.jsx';
import TodoView from './components/TodoView.jsx';
import LunchView from './components/LunchView.jsx';
import WeatherView from './components/WeatherView.jsx';
import { isLunchTime, pickMeal, menuDay, orderMeals } from './utils/lunch.js';

// 'light'/'dark' settings are direct; 'auto' switches at sunrise/sunset for
// the location saved in the companion app. Falls back to 'dark' (this
// project's original, only-ever-shipped look) if settings haven't loaded
// yet or auto mode has no location/sun-times to go on.
function effectiveTheme(settings, now) {
  if (!settings) return 'dark';
  if (settings.theme === 'light' || settings.theme === 'dark') return settings.theme;
  if (!settings.sunrise || !settings.sunset) return 'dark';
  const sunrise = new Date(settings.sunrise);
  const sunset = new Date(settings.sunset);
  return now >= sunrise && now < sunset ? 'light' : 'dark';
}

// Is the wall supposed to be showing the weather right now?
//
// weatherEnabled is the only gate: the companion app's on/off switch decides
// whether the view appears at all, so the interval below is purely "how often
// once it's on". (An interval of 0 still suppresses the view as well, because
// the settings API still accepts it for older clients — two ways to say off
// is harmless, one of them being a switch people can find.)
//
// Measured against the clock rather than counted down by a timer, which is
// what makes this work at all on a display nobody is looking after: no state
// to keep, nothing to drift, nothing to reset, and a display that restarts
// mid-window lands back in the right place instead of either skipping its
// turn or starting a fresh one. Two displays on the same network also agree
// without talking to each other, since they share a clock.
//
// The window is anchored to the interval rather than to whenever the setting
// was turned on, so with an hourly interval the weather appears on the hour
// and at the same minute past it every hour — predictable to wait for, which
// matters more than it sounds for something on a wall in a room someone
// walks through.
function isWeatherTime(settings, now) {
  if (!settings?.weatherEnabled) return false;
  const intervalMs = Number(settings?.weatherIntervalMinutes || 0) * 60_000;
  if (intervalMs <= 0) return false;
  const durationMs = Number(settings?.weatherDurationSeconds || 0) * 1000;
  return now.getTime() % intervalMs < durationMs;
}

// How often the rotation is re-checked while it's enabled. Shorter than the
// smallest duration the companion app offers (30s), because a check that ran
// less often than the shortest window could step clean over it and the view
// would never appear at all.
const WEATHER_CHECK_MS = 5_000;

// Wall display text-size multipliers, matching TEXT_SCALES in
// server/src/routes/settings.js. Kept as a number rather than a named size so
// the value can go straight onto <html> as --text-scale, which every
// font-size token and the agenda/to-do shrink-to-fit calculations read.
const TEXT_SCALES = [0.85, 1, 1.15, 1.3];

function textScaleOf(settings) {
  const scale = Number(settings?.textScale);
  return TEXT_SCALES.includes(scale) ? scale : 1;
}

export default function App() {
  const { calendar, calendarGrid, todo, settings, weather, lunch, connected } = useWebSocket();

  // Its own clock, same pattern as CalendarView/DayAgenda: this only needs
  // to catch the sunrise/sunset boundary passing, not tick every second, so
  // once a minute is plenty.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  // Whether the full-screen weather view is up, and the moment it went up.
  // Only ever transitions between "off" (null) and "on" (a timestamp): a new
  // Date is stamped in on the way in and then left alone, so the 5s check
  // below doesn't re-render the display twelve times a minute while the
  // weather is up. The view keeps its own clock for the time readout.
  const [weatherSince, setWeatherSince] = useState(null);
  useEffect(() => {
    // Keyed on the switch rather than the interval: turning the weather view
    // off has to bring it down even though its interval is still perfectly
    // good, and gating on the interval would have kept it up.
    if (!settings?.weatherEnabled) {
      setWeatherSince(null);
      return;
    }
    const check = () =>
      setWeatherSince((upSince) => {
        if (!isWeatherTime(settings, new Date())) return null;
        return upSince || new Date();
      });
    check();
    const timer = setInterval(check, WEATHER_CHECK_MS);
    return () => clearInterval(timer);
  }, [settings?.weatherEnabled, settings?.weatherIntervalMinutes, settings?.weatherDurationSeconds]);

  useEffect(() => {
    document.documentElement.dataset.theme = effectiveTheme(settings, now);
  }, [settings, now]);

  // The companion app's Text size setting. A custom property on <html>, so
  // every font token in tokens.css picks it up without a re-render, and the
  // components that measure their own text (DayAgenda/TodoView/CalendarView)
  // can read the same value from props below.
  const textScale = textScaleOf(settings);
  useEffect(() => {
    document.documentElement.style.setProperty('--text-scale', String(textScale));
  }, [textScale]);

  const privacyMode = Boolean(settings?.privacyMode);

  // Landscape only (see .secondary in base.css -- ignored by portrait's
  // own column split) -- the exact pixel height CalendarView measured for
  // today's agenda, so the line between it and the to-do list lands on
  // one of the calendar's own row lines instead of an arbitrary split.
  // null until the first measurement lands (effectively instant --
  // CalendarView measures in useLayoutEffect, before paint) or if it's
  // ever unmeasurable, in which case .secondary's own CSS fallback covers it.
  const [todayHeight, setTodayHeight] = useState(null);

  // The school lunch view replaces the to-do slot during its window, and only
  // when there's actually a menu to draw: today's normally, or tomorrow's when
  // "Show tomorrow's menu" moves the view forward a day. The second half is what
  // keeps it from being a worse to-do list: whichever day is selected, a weekend
  // or holiday has no menu, and a week that hasn't arrived yet is just a pending
  // fetch -- in both cases the to-do list stays up rather than the wall showing
  // an empty panel. Re-evaluated every minute off the same `now` clock the theme
  // switch uses, so the view appears and hands back on its own as the day passes.
  const lunchDay = isLunchTime(settings, now) ? menuDay(lunch, settings, now) : null;
  // Order so the meal pickMeal would show leads, then hand the whole set to the
  // view: with alternation off it draws the first, with it on the cycle starts
  // there and flips between however many meals the day actually serves.
  const lunchMeals = lunchDay
    ? orderMeals(lunchDay.meals, pickMeal(lunchDay.meals.map((entry) => entry.meal)))
    : null;

  // The weather view replaces the display outright, so it needs something to
  // show: a location, and a reading fetched for it. Without either the
  // calendar stays up rather than the wall blanking to an error — the same
  // reason WeatherWidget renders nothing at all without a reading.
  const showWeather = weatherSince !== null && Boolean(weather?.hourly?.length || weather?.daily?.length);

  // The handover between the two views. Only one is ever mounted: the
  // calendar is the fallback, so it's up whenever the weather isn't, and the
  // weather replaces it for its window. The class is what fades the view
  // currently on the wall off or the new one up (see useViewSwap.js and
  // .view-layer--leaving/.view-layer--entering in base.css) — empty whenever
  // there's no handover in progress, which is almost always.
  const swap = useViewSwap(showWeather ? 'weather' : 'calendar');
  const layerClass = swap.phase === 'idle' ? '' : `view-layer--${swap.phase}`;

  if (swap.view === 'weather') {
    return <WeatherView weather={weather} settings={settings} className={layerClass} />;
  }

  return (
    <div className={layerClass ? `app ${layerClass}` : 'app'}>
      <CalendarHeader connected={connected} settings={settings} />
      <div className="body">
        <CalendarView
          events={calendarGrid}
          privacyMode={privacyMode}
          textScale={textScale}
          onMeasureSplit={setTodayHeight}
        />
        <div className="secondary" style={{ '--today-height': todayHeight ? `${todayHeight}px` : undefined }}>
          <DayAgenda events={calendar} privacyMode={privacyMode} settings={settings} textScale={textScale} />
          {lunchMeals ? (
            <LunchView
              meals={lunchMeals}
              tomorrow={lunchDay.tomorrow}
              alternateSeconds={settings?.schoolLunchAlternateSeconds}
              weather={weather}
              settings={settings}
            />
          ) : (
            <TodoView
              tasks={todo}
              privacyMode={privacyMode}
              weather={weather}
              settings={settings}
              textScale={textScale}
            />
          )}
        </div>
      </div>
    </div>
  );
}
