// The wall display's type scale.
//
// The values are the multipliers the API validates against (TEXT_SCALES in
// server/src/routes/settings.js) with friendly labels; the wall turns the
// chosen one into --text-scale, which its font tokens and its agenda/to-do
// shrink-to-fit ranges are built from. Adding an option means adding it here
// and there -- a value the server doesn't know is a 400, not a silently
// ignored control.
const TEXT_SIZE_OPTIONS = [
  { value: 0.85, label: 'Small' },
  { value: 1, label: 'Default' },
  { value: 1.15, label: 'Large' },
  { value: 1.3, label: 'Extra large' },
];

// A miniature of the wall's own typography, not a screenshot: the month/year,
// clock, agenda row and to-do row use the same relative sizes as their
// real counterparts, multiplied by the selected scale. It re-renders from the
// optimistically updated `settings` prop (see patchSetting in App.jsx), so
// choosing a size updates the preview immediately rather than waiting for the
// PATCH to come back.
export default function TextSizeSettings({ settings, settingsLoading, onSetTextScale }) {
  const scale = Number(settings?.textScale ?? 1) || 1;

  return (
    <div className="text-size-settings">
      <p className="settings-label section-label">Text size</p>
      <p className="location-settings__hint">Changes how large the text appears on the wall display.</p>

      <div className="segmented" role="group" aria-label="Wall display text size">
        {TEXT_SIZE_OPTIONS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={`segmented__option${scale === value ? ' is-active' : ''}`}
            disabled={settingsLoading}
            onClick={() => onSetTextScale(value)}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        className="text-preview"
        style={{ '--preview-text-scale': scale }}
        // Decorative sample text, so a screen reader should hear the setting
        // itself rather than a pretend calendar entry.
        aria-hidden="true"
      >
        <div className="text-preview__header">
          <span className="text-preview__date">
            September <span className="text-preview__year">2026</span>
          </span>
          <span className="text-preview__clock">10:09 am</span>
        </div>

        <div className="text-preview__body">
          <div className="text-preview__panel">
            <p className="text-preview__heading">Tuesday, September 15th</p>
            <div className="text-preview__row">
              <span className="text-preview__time">9:30 am</span>
              <span className="text-preview__pill">Dentist appointment</span>
            </div>
            <div className="text-preview__row">
              <span className="text-preview__time">2:00 pm</span>
              <span className="text-preview__pill text-preview__pill--green">Soccer practice</span>
            </div>
          </div>

          <div className="text-preview__panel text-preview__panel--todo">
            <p className="text-preview__heading">To Do</p>
            <div className="text-preview__todo-row">
              <span className="text-preview__checkbox" />
              Buy groceries
            </div>
            <div className="text-preview__todo-row text-preview__todo-row--done">
              <span className="text-preview__checkbox text-preview__checkbox--done" />
              Water the plants
            </div>
          </div>
        </div>

        <p className="text-preview__caption">Wall display preview</p>
      </div>

      <p className="settings-notice">
        The agenda and to-do list still shrink to fit a busy day, so the size you pick is their starting size.
      </p>
    </div>
  );
}
