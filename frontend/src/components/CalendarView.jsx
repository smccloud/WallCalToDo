import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WEEKDAYS, addDays, buildMonthGrid, dateKey, parseLocalDate, sortDayEvents } from '../utils/date.js';
import { holidayFor } from '../utils/holidays.js';
import BirthdayMark from './BirthdayMark.jsx';

// Placeholder presentation only — swap this markup/styling for the real
// design later. Data shape stays the same: [{ id, title, start, end, allDay, location, calendarLabel, color }]
// `msOverflowCount` is Microsoft-only and rare — see the MS_EVENTS_PER_DAY cap
// in server/src/services/msCalendarService.js. Absent everywhere else, so it
// needs no provider check here.

// Must match .calendar-bar's height in base.css — this number is what lays
// out the bar lanes, and the stylesheet is what draws them, so if they drift
// the lanes overlap. The height is scaled by the companion app's Text size
// setting (see textScale below) to match .calendar-bar's scaled CSS height;
// the gap stays fixed, like the event list's own 4px gap.
const BAR_HEIGHT = 30;
const BAR_GAP = 4;
// Matches .calendar-cell__events' own `gap` in base.css — DayCell's fit
// calculation below needs the same number to sum real rendered pill
// heights correctly.
const EVENT_GAP = 4;
// Not a real cap on how many can be *shown* (DayCell measures that per
// cell, against the real rendered height, so it's correct on any screen
// size and for any month length) — just a defensive ceiling on how many
// get rendered at all, for the pathological case of a day with dozens of
// events.
const MEASURE_CAP = 12;

// One calendar day cell. Renders every one of today's events up front and
// measures, via ref, how many actually fit in the real available height
// (the cell's own — which depends on the screen's actual size and how
// many week rows this month has, neither knowable ahead of time) before
// the browser paints, then re-renders trimmed to that count — so "+N more"
// only ever appears when N events truly don't fit, not because of a flat
// guessed limit. Re-measures whenever this day's event list changes; a
// month change also naturally re-measures every cell, since each one is
// keyed by date and get a fresh mount with the new month's row heights.
function DayCell({ date, inMonth, isToday, dayEvents, barsSpace, gridRow, gridColumn, privacyMode, holiday }) {
  const cappedEvents = dayEvents.slice(0, MEASURE_CAP);
  const listRef = useRef(null);
  // Starts optimistic (all of them) — the effect below measures and trims
  // this before the browser ever paints, so there's no flash of
  // too-many-events. CalendarView gives this component a key that includes
  // this day's event IDs and its barsSpace (see the cells.map() below), so
  // whenever either changes this remounts — a clean fresh mount is what
  // resets this back to "show everything" so the effect can measure
  // against the complete set again, rather than only ever re-checking
  // whatever a previous measurement already trimmed down to.
  const [visibleCount, setVisibleCount] = useState(cappedEvents.length);

  useLayoutEffect(() => {
    const ul = listRef.current;
    if (!ul) return;

    function fitCount(available) {
      let used = 0;
      let count = 0;
      for (const child of ul.children) {
        const height = child.getBoundingClientRect().height;
        const next = used + height + (count > 0 ? EVENT_GAP : 0);
        if (next > available) break;
        used = next;
        count++;
      }
      return count;
    }

    let count = fitCount(ul.clientHeight);

    if (count < cappedEvents.length) {
      // Everything didn't fit, so a "+N more" badge is about to appear —
      // but it's a sibling of this list in the same flex column
      // (.calendar-cell), so it eats into the list's own share of the
      // cell's height once it's there. The count above was measured
      // against the taller "no badge yet" height, which can overstate
      // what actually fits (e.g. a 3rd pill "fits" the full cell but
      // not the cell-minus-badge). Insert a real (invisible) badge and
      // re-measure against the space it actually leaves, rather than
      // guess its height — cheap, and exactly right for any theme/font.
      const cell = ul.parentElement;
      const probe = document.createElement('span');
      probe.className = 'calendar-cell__more';
      probe.textContent = '+1 more';
      probe.style.visibility = 'hidden';
      cell.appendChild(probe);
      count = fitCount(ul.clientHeight);
      cell.removeChild(probe);
    }

    setVisibleCount(count);
    // Runs once per mount, which is exactly when a (re-)measure is needed
    // — see the key comment above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibleEvents = cappedEvents.slice(0, visibleCount);
  const hiddenCount = dayEvents.length - visibleEvents.length;

  return (
    <div
      className={[
        'calendar-cell',
        inMonth ? '' : 'calendar-cell--outside',
        isToday ? 'calendar-cell--today' : '',
        holiday ? 'calendar-cell--holiday' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      // The holiday's own calendar color, so its day marker matches the pill
      // it also renders in the same cell (and its letter-circle in the legend)
      // rather than being a fixed color of its own.
      style={{ gridRow, gridColumn, '--holiday-color': holiday?.color || undefined }}
    >
      {/* Day number, and on a decorated holiday the image that holiday is
          conventionally represented by beside it (which one that is per
          holiday is in utils/holidays.js). The ring behind the number
          already says a holiday is here; this says which one, without
          reading the pill underneath — which on a busy day may be trimmed
          to "+N more", and which nobody across the room can read anyway.

          The icon is aria-hidden because it's decoration rather than
          information the day number and the pill's own title don't already
          carry (and a screen reader turns an emoji into a stream of "party
          popper"). It stays visible in privacy mode for the same reason the
          ring does: it marks a date. */}
      <div className="calendar-cell__header">
        <span className="calendar-cell__day">{date.getDate()}</span>
        {holiday?.icon && (
          <span className="calendar-cell__holiday-icon" aria-hidden="true">
            {holiday.icon}
          </span>
        )}
      </div>
      <ul className="calendar-cell__events" ref={listRef} style={barsSpace > 0 ? { marginTop: barsSpace } : undefined}>
        {visibleEvents.map((event) => (
          <li
            key={event.id}
            className="event-pill calendar-cell__event"
            style={{ '--event-color': event.color || 'var(--color-accent)' }}
          >
            {/* Privacy mode: keep the colored pill itself (that's the
                point — at a glance there's still "something at 2pm"),
                just never render the title text that would say what
                it is. The birthday cake goes with the title: it decorates
                the text rather than standing in for it. */}
            {!privacyMode && (
              <>
                {/* A sibling of the text, not part of it: the text below is
                    clamped to three lines and clipped, so a cake inside it
                    would be the first thing truncated away on a narrow cell —
                    which is exactly where marking the day matters most. */}
                {event.isBirthday && <BirthdayMark />}
                <span className="calendar-cell__event-text">{event.title}</span>
              </>
            )}
            {/* How many more Microsoft events this day had that the server's
                per-day cap dropped — stamped on the last one it did keep (see
                limitToPerDay), so it lands where the hidden ones would have
                been and reads as continuing past this item.

                Inline rather than a row of its own for the reason the cell
                measures itself: a sibling here would cost the day a line of
                height, which on a busy day is what tips the cell over into
                showing its own "+N more" — replacing one silent truncation
                with a louder one.

                Also the one thing that stays legible in privacy mode, since
                it's a count rather than a title, matching the "+N more" badge
                below, which shows regardless.

                Nothing renders here when the pill carrying the count was itself
                trimmed off by the fit measurement above — but on a day that
                full, the "+N more" badge is already saying the day isn't
                complete, which is the same information this would have given. */}
            {event.msOverflowCount > 0 && (
              <span className="calendar-cell__event-overflow">+{event.msOverflowCount}</span>
            )}
          </li>
        ))}
      </ul>
      {/* Pinned outside the (overflow-clipped) events list so it's always
          fully visible — if space is tight, an event's text gets clipped
          before this ever would. */}
      {hiddenCount > 0 && <span className="calendar-cell__more">+{hiddenCount} more</span>}
    </div>
  );
}

// A day's inclusive start/end as local Date objects (midnight both ends).
function eventDateRange(event) {
  const start = parseLocalDate(event.start);
  let end = parseLocalDate(event.end || event.start);
  // Google's all-day event end date is exclusive (the day *after* the
  // event's real last day) — pull it back one so a 3-day trip's range
  // actually ends on its last real day instead of the day after.
  if (event.allDay) end = addDays(end, -1);
  return { start, end };
}

export default function CalendarView({ events, privacyMode, onMeasureSplit, textScale = 1 }) {
  const [now, setNow] = useState(() => new Date());
  const sectionRef = useRef(null);
  const weekRowRefs = useRef({});
  // The rendered height of a multi-day bar at the current Text size setting.
  // Everything that lays bars out (the cells' reserved space and the bar's
  // own inline offset) uses this, so the two never disagree.
  const barHeight = BAR_HEIGHT * textScale;

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const todayKey = dateKey(now);
  const cells = buildMonthGrid(now.getFullYear(), now.getMonth());
  const weekCount = cells.length / 7;

  // Landscape layout (see App.jsx/base.css) puts today's agenda and the
  // to-do list in a column beside the calendar instead of below it, and
  // the line between those two should land on one of the calendar's own
  // row lines rather than an arbitrary split -- specifically the first
  // one past the halfway point of the shared height. Row height isn't a
  // fixed number (a 4-week February and a 6-week month divide the same
  // space differently — see the calendar-grid's own gridTemplateRows
  // below), so this measures the real rendered rows via a ref per week
  // (weekRowRefs) instead of computing it by hand. Only the boundary
  // *positions* matter here, not their content, so this re-measures on
  // weekCount changing (a new month), on the Text size setting changing
  // (which can change the header's height and so this section's own), and
  // on window resize (this display doesn't need to handle being rotated
  // live, but the layout does need to stay correct if the browser window
  // itself is resized) — not on `events` changing, since every week row is
  // the same height (`1fr`) regardless of what's in it.
  useLayoutEffect(() => {
    if (!onMeasureSplit) return;
    function measure() {
      const section = sectionRef.current;
      if (!section) return;
      const sectionRect = section.getBoundingClientRect();
      const halfway = sectionRect.height / 2;
      let chosen = null;
      for (let week = 0; week < weekCount; week++) {
        const marker = weekRowRefs.current[week];
        if (!marker) continue;
        const bottom = marker.getBoundingClientRect().bottom - sectionRect.top;
        if (bottom > halfway) {
          chosen = bottom;
          break;
        }
      }
      onMeasureSplit(chosen);
    }
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [weekCount, onMeasureSplit, textScale]);

  const gridStart = cells[0].date;
  const gridEnd = cells[cells.length - 1].date;
  const indexByKey = new Map(cells.map(({ date }, i) => [dateKey(date), i]));

  // Multi-day events (trips, multi-day all-day blocks, ...) render as a
  // continuous bar across the days they cover instead of a repeated pill
  // in each day — same idea as Google Calendar's all-day event rows.
  // Anything that's only a single day still renders as a normal pill.
  const multiDayEvents = [];
  const singleDayEventsByKey = {};
  for (const event of events) {
    const { start, end } = eventDateRange(event);
    if (dateKey(start) === dateKey(end)) {
      if (start < gridStart || start > gridEnd) continue; // outside the visible month
      (singleDayEventsByKey[dateKey(start)] ||= []).push(event);
      continue;
    }
    if (end < gridStart || start > gridEnd) continue; // entirely outside the visible month
    const clippedStart = start < gridStart ? gridStart : start;
    const clippedEnd = end > gridEnd ? gridEnd : end;
    multiDayEvents.push({
      event,
      startIdx: indexByKey.get(dateKey(clippedStart)),
      endIdx: indexByKey.get(dateKey(clippedEnd)),
      // Whether the visible edge is the event's *real* start/end, or just
      // where it happens to get cut off by this month's grid — only a
      // real edge gets a rounded cap; a cut-off edge stays square, same
      // convention as it continuing into another week row.
      isRealStart: dateKey(clippedStart) === dateKey(start),
      isRealEnd: dateKey(clippedEnd) === dateKey(end),
    });
  }
  multiDayEvents.sort((a, b) => a.startIdx - b.startIdx || b.endIdx - b.startIdx - (a.endIdx - a.startIdx));

  // Lay multi-day bars out into stacking "lanes" per week row (greedy:
  // reuse the first lane whose last bar already ended before this one
  // starts), so overlapping date ranges stack instead of colliding.
  // laneCountByCell tracks how many lanes are actually occupied at each
  // individual day, not the week's max — a day with no bar over it (even
  // if some other day in the same week has one) reserves no space at
  // all, instead of every day in the row reserving the row's busiest
  // day's worth of space for bars that were never above it.
  const bars = [];
  const laneCountByCell = Array.from({ length: weekCount }, () => new Array(7).fill(0));
  const laneEndByWeek = Array.from({ length: weekCount }, () => []);
  for (const { event, startIdx, endIdx, isRealStart, isRealEnd } of multiDayEvents) {
    const firstWeek = Math.floor(startIdx / 7);
    const lastWeek = Math.floor(endIdx / 7);
    for (let week = firstWeek; week <= lastWeek; week++) {
      const weekStart = week * 7;
      const colStart = Math.max(startIdx, weekStart) - weekStart;
      const colEnd = Math.min(endIdx, weekStart + 6) - weekStart;
      const laneEnds = laneEndByWeek[week];
      let lane = laneEnds.findIndex((endCol) => endCol < colStart);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = colEnd;
      for (let col = colStart; col <= colEnd; col++) {
        laneCountByCell[week][col] = Math.max(laneCountByCell[week][col], lane + 1);
      }
      bars.push({
        event,
        week,
        lane,
        colStart,
        colEnd,
        isStart: week === firstWeek && isRealStart,
        isEnd: week === lastWeek && isRealEnd,
      });
    }
  }

  return (
    <section className="calendar-section" ref={sectionRef}>
      <div className="calendar-grid" style={{ gridTemplateRows: `auto repeat(${weekCount}, minmax(0, 1fr))` }}>
        {WEEKDAYS.map((day, i) => (
          <div key={day} className="calendar-grid__weekday" style={{ gridRow: 1, gridColumn: i + 1 }}>
            {day}
          </div>
        ))}
        {/* Invisible, zero-content markers — one per week row, column 1
            only (a boundary's vertical position is the same across every
            column in its row, so there's no need to span all 7) — purely
            so the effect above has something real to measure via
            getBoundingClientRect(), rather than re-deriving row heights
            by hand from gap/border/padding values that'd need updating
            here too if any of them ever changed. */}
        {Array.from({ length: weekCount }, (_, week) => (
          <div
            key={`row-marker-${week}`}
            ref={(el) => {
              if (el) weekRowRefs.current[week] = el;
            }}
            aria-hidden="true"
            style={{ gridRow: week + 2, gridColumn: 1, pointerEvents: 'none' }}
          />
        ))}
        {cells.map(({ date, inMonth }, i) => {
          const key = dateKey(date);
          const week = Math.floor(i / 7);
          const dayEvents = sortDayEvents(singleDayEventsByKey[key] || []);
          const barsSpace = laneCountByCell[week][i % 7] * (barHeight + BAR_GAP);
          // The matched holiday rather than just a yes/no: off the one
          // match come the day's ring color (the event's own calendar color)
          // and the icon beside the number. Searched over the full
          // dayEvents list rather than the trimmed visibleEvents below, so a
          // holiday whose pill doesn't fit on a busy day (and ends up behind
          // "+N more") still marks its day.
          const holiday = dayEvents.map(holidayFor).find(Boolean) || null;
          return (
            <DayCell
              // Content-aware, not just the date: this day's own event IDs
              // plus the bar space above it (from other days' multi-day
              // events sharing this week) are exactly the two things that
              // affect how many events fit, so either changing should
              // force a fresh mount and re-measure — see DayCell's comment.
              // The Microsoft "+n" counts ride along in the same string: an
              // inline marker narrows the title beside it, which can wrap it
              // onto an extra line and make that pill taller. The bars above
              // need no equivalent — .calendar-bar is a fixed height with
              // nowrap text, so nothing inside it can change how tall it is.
              // textScale is part of the key too: when the Text size setting
              // changes, the header/pill heights change even on a day with no
              // bars, so every cell needs a fresh mount to re-measure.
              key={`${key}:${dayEvents
                .map((event) => `${event.id}${event.msOverflowCount || ''}`)
                .join(',')}:${barsSpace}:${textScale}`}
              date={date}
              inMonth={inMonth}
              isToday={key === todayKey}
              dayEvents={dayEvents}
              barsSpace={barsSpace}
              gridRow={week + 2}
              gridColumn={(i % 7) + 1}
              privacyMode={privacyMode}
              holiday={holiday}
            />
          );
        })}
        {bars.map(({ event, week, lane, colStart, colEnd, isStart, isEnd }) => (
          <div
            key={`${event.id}-${week}`}
            className="event-pill calendar-bar"
            style={{
              gridRow: week + 2,
              gridColumn: `${colStart + 1} / ${colEnd + 2}`,
              marginTop: `calc(var(--space-xs) + var(--calendar-day-height) + 2px + ${lane * (barHeight + BAR_GAP)}px)`,
              marginLeft: isStart ? 'var(--space-xs)' : 0,
              marginRight: isEnd ? 'var(--space-xs)' : 0,
              borderTopLeftRadius: isStart ? 15 * textScale : 0,
              borderBottomLeftRadius: isStart ? 15 * textScale : 0,
              borderTopRightRadius: isEnd ? 15 * textScale : 0,
              borderBottomRightRadius: isEnd ? 15 * textScale : 0,
              // A cut-off edge (the event continues onto the next/previous
              // week row, not its real start/end) drops its stroke entirely
              // instead of drawing a line at the screen edge — reads as
              // "flows into the next row" rather than "event ends here".
              borderLeftWidth: isStart ? 2 : 0,
              borderRightWidth: isEnd ? 2 : 0,
              // A real start's text sits at marginLeft (--space-xs) +
              // border (2px) + the bar's own 10px padding = 20px in from
              // the column edge — the same inset a per-day event pill's
              // text has (cell padding 8px + its own border 2px + pill
              // padding 10px). A cut-off left edge has neither that margin
              // nor that border, so its padding needs to make up the same
              // 18px on its own to keep both lined up.
              paddingLeft: isStart ? undefined : 'calc(var(--space-xs) + 12px)',
              '--event-color': event.color || 'var(--color-accent)',
            }}
          >
            {!privacyMode && event.title}
          </div>
        ))}
      </div>
    </section>
  );
}
