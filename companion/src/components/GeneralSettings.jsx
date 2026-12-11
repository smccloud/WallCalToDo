import LocationSettings from './LocationSettings.jsx';
import ThemeSettings from './ThemeSettings.jsx';
import TimeFormatSettings from './TimeFormatSettings.jsx';
import TextSizeSettings from './TextSizeSettings.jsx';
import UnitsSettings from './UnitsSettings.jsx';
import SchoolLunchSettings from './SchoolLunchSettings.jsx';
import WeatherViewSettings from './WeatherViewSettings.jsx';

// Privacy, then location (shared by theme and the units below, so it comes
// before both), then theme, then time format (also location-free, and part
// of how the display looks like the theme above it), then text size (how
// large that type reads), then units, then the display-content settings — the
// per-provider section on/offs (Microsoft's and Google's, each deciding
// whether that provider's content shows on the wall) plus the similar-event
// merge right beneath them, all sitting with the display-content settings
// rather than the account sections further down the page — then the school
// lunch view, which is also display content (it swaps the to-do list for a
// menu) and can use the location above to look a district up but doesn't need
// one — then the full-screen weather view, last, because it's the one setting
// here that depends on everything above it: it needs a location, and it's
// about what the display does with one rather than how it looks.
export default function GeneralSettings({
  settings,
  settingsLoading,
  onSetPrivacyMode,
  onSetTheme,
  onSetAdvancedEnabled,
  onSetMicrosoftEnabled,
  onSetGoogleEnabled,
  onSetMergeSimilarEvents,
  onSetOffset,
  onSetTextScale,
  onSetTempUnit,
  onSetWindUnit,
  onSetPrecipUnit,
  onSetTimeFormat,
  onSetClockShowSeconds,
  onSetClockFlashDivider,
  onSetWeatherInterval,
  onSetWeatherDuration,
  onSetWeatherHourlyHours,
  onSetWeatherDailyDays,
  onSetWeatherEnabled,
  onSetShowSunTimes,
  onSetShowAirQuality,
  onSetSchoolLunchEnabled,
  onSetSchoolLunch,
  onSaveLocation,
  onError,
}) {
  return (
    <section className="settings-card">
      <div className="privacy-toggle">
        <span className="settings-label">Privacy mode</span>
        <label className="switch">
          <input
            type="checkbox"
            checked={Boolean(settings?.privacyMode)}
            disabled={settingsLoading}
            onChange={(e) => onSetPrivacyMode(e.target.checked)}
          />
          <span className="switch__track" />
        </label>
      </div>
      <p className="privacy-toggle__hint">
        Hides event titles (only their colored pills stay visible) and replaces today's agenda and the to-do
        list with a placeholder notice on the wall display.
      </p>

      <LocationSettings settings={settings} onSaveLocation={onSaveLocation} onError={onError} />

      <ThemeSettings
        settings={settings}
        settingsLoading={settingsLoading}
        onSetTheme={onSetTheme}
        onSetAdvancedEnabled={onSetAdvancedEnabled}
        onSetOffset={onSetOffset}
      />

      <TimeFormatSettings
        settings={settings}
        settingsLoading={settingsLoading}
        onSetTimeFormat={onSetTimeFormat}
        onSetClockShowSeconds={onSetClockShowSeconds}
        onSetClockFlashDivider={onSetClockFlashDivider}
      />

      <TextSizeSettings
        settings={settings}
        settingsLoading={settingsLoading}
        onSetTextScale={onSetTextScale}
      />

      <UnitsSettings
        settings={settings}
        settingsLoading={settingsLoading}
        onSetTempUnit={onSetTempUnit}
        onSetWindUnit={onSetWindUnit}
        onSetPrecipUnit={onSetPrecipUnit}
      />

      <div className="sun-times-toggle">
        <span className="settings-label">Show sunrise/sunset</span>
        <label className="switch">
          <input
            type="checkbox"
            checked={settings?.showSunTimes !== false}
            disabled={settingsLoading}
            onChange={(e) => onSetShowSunTimes?.(e.target.checked)}
          />
          <span className="switch__track" />
        </label>
      </div>
      <p className="sun-times-toggle__hint">
        Shows next sunrise or sunset time in the calendar header.
      </p>

      <div className="air-quality-toggle">
        <span className="settings-label">Show air quality</span>
        <label className="switch">
          <input
            type="checkbox"
            checked={settings?.showAirQuality !== false}
            disabled={settingsLoading}
            onChange={(e) => onSetShowAirQuality?.(e.target.checked)}
          />
          <span className="switch__track" />
        </label>
      </div>
      <p className="air-quality-toggle__hint">
        Shows AQI in the weather widget when available.
      </p>

      <div className="microsoft-toggle">
        <span className="settings-label">Show Microsoft Accounts</span>
        <label className="switch">
          <input
            type="checkbox"
            checked={Boolean(settings?.microsoftEnabled)}
            disabled={settingsLoading}
            onChange={(e) => onSetMicrosoftEnabled(e.target.checked)}
          />
          <span className="switch__track" />
        </label>
      </div>
      <p className="microsoft-toggle__hint">
        Shows your Office365 calendars and to-do lists on the wall display. Turn it off to leave them out
        without disconnecting the account.
      </p>

      <div className="google-toggle">
        <span className="settings-label">Show Google Accounts</span>
        <label className="switch">
          <input
            type="checkbox"
            checked={Boolean(settings?.googleEnabled)}
            disabled={settingsLoading}
            onChange={(e) => onSetGoogleEnabled(e.target.checked)}
          />
          <span className="switch__track" />
        </label>
      </div>
      <p className="google-toggle__hint">
        Shows your Google calendars and tasks on the wall display. Turn it off to leave them out without
        disconnecting the account.
      </p>

      <div className="merge-events-toggle">
        <span className="settings-label">Combine similar events</span>
        <label className="switch">
          <input
            type="checkbox"
            checked={Boolean(settings?.mergeSimilarEvents)}
            disabled={settingsLoading}
            onChange={(e) => onSetMergeSimilarEvents(e.target.checked)}
          />
          <span className="switch__track" />
        </label>
      </div>
      <p className="merge-events-toggle__hint">
        When two calendars list the same event on the same day and time with similar names, shows it once
        instead of twice — e.g. "NO SCHOOL" and "K-12 No School".
      </p>

      <SchoolLunchSettings
        settings={settings}
        settingsLoading={settingsLoading}
        onSetSchoolLunchEnabled={onSetSchoolLunchEnabled}
        onSetSchoolLunch={onSetSchoolLunch}
      />

      <WeatherViewSettings
        settings={settings}
        settingsLoading={settingsLoading}
        onSetWeatherInterval={onSetWeatherInterval}
        onSetWeatherDuration={onSetWeatherDuration}
        onSetWeatherHourlyHours={onSetWeatherHourlyHours}
        onSetWeatherDailyDays={onSetWeatherDailyDays}
        onSetWeatherEnabled={onSetWeatherEnabled}
      />
    </section>
  );
}
