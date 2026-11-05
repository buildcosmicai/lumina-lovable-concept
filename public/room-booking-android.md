# Lumina DXP — Android room-panel booking

## Screens
Preview: /room-booking. Meridian only for now; select light/dark and each state. Atelier and Orbit are deferred. This preview uses local sample state, not calendar writes.

**Booking off is the baseline.** A room with booking switched off renders the standard read-only Meridian layout: no action strip, no reason text, no empty gap. The bookable versions are the same screens (free, starting soon, busy; light and dark; tablet and phone) plus the action strip. Reason lines such as "Outside booking hours" and "Less than 15 minutes free" appear only for rooms that have booking on.

## Company logo
The customer's company logo replaces the Meridian wordmark at the top-left; the skew mark is hidden and the small line drops "LUMINA /", keeping only "ROOM 02". A workspace logo is the default for every room, and a room can override it with its own logo. Customers upload light and dark variants; the panel shows the variant matching its appearance. Size the logo to the wordmark's height (52 px at 1920 × 1080, about 30 dp on tablet, 22 dp on phone) and constrain its width; never stretch it. If no logo is set, keep the Meridian lockup.

Free: 15/30/60 minute chips only when they fit; Book now. 20 minutes free offers only 15. Under 15 minutes: no booking. Starting soon: hide booking when less than 15 minutes remain. Outside hours and server-revoked permission: hide actions. Offline: retain last-known room status, mark calendar offline, no queue.

**Two kinds of busy meeting.** The panel can only change meetings it created itself.
- Booked at panel (title "Booked at panel"): Extend 15 min and End early. Back-to-back disables Extend and states the next start time.
- Any other meeting: no Extend and no End early. Keep the normal busy screen with a quiet line "Booked in the calendar" — not styled as an error.

Working disables all booking actions. Success says Booked/Extended until the resulting time, or Meeting ended, then returns after 4 seconds. Conflict refreshes to the winning event and offers Dismiss. Failure offers Try again and Dismiss while retaining the status screen. Error, PIN and confirmation expire after 20 seconds. Do not let a late operation response reopen a dismissed screen; use operation IDs and cancel stale requests.

## Timetable and Information panels
Both open from the header and match the existing Meridian panels. Full-screen, titled "Room name / Timetable" with subtitle "Read-only agenda". Close button top right, at least 48 dp. Day navigation: previous/next day arrows, a Today pill, and day and week views. Range is today up to 6 days ahead, never the past; previous is disabled on today, next on the last day. Agenda rows show time range ("09:00 — 10:00"), meeting title (or "Reserved meeting" when private), then the organizer when privacy allows. An empty day says "No meetings scheduled." A small line under the navigation reads "Calendar · time zone"; when only today and tomorrow are available it adds "full agenda unavailable (today and tomorrow only)" and navigation stops at tomorrow. The panel closes by itself after 45 seconds without touch and when the calendar goes offline; it refreshes every 5 minutes while open. Meetings booked at the panel show as "Booked at panel" with no organizer.

Information uses the same full-screen pattern: room name, building and floor on one line, capacity ("12 people"), then the location line — each only if the data exists. No equipment line; there is no equipment data. Both panels stay reachable and usable in the booking layout, on tablet and phone, in light and dark.

## Compose component list
| Component | Tablet dp | Phone dp | States |
|---|---|---|---|
| DurationChip | 104×64 | 88×56 | selected, enabled, omitted if too long |
| PrimaryAction | min 240×72 | min 200×56 | enabled, disabled, working |
| SecondaryAction | min 160×64 | min 128×56 | enabled, disabled |
| IconAction | 64×64 | 56×56 | enabled, focused |
| EndConfirmation | 480 wide, 32 inset | min(480, available width−32), 16 inset | Keep focused by default, End meeting |
| PinPad | 3 columns, 16 gaps; keys min 72×64 | 3 columns, 8 gaps; keys min 72×56 | empty, entered, wrong, locked, working |
| InlineFeedback | full action-row width, min 88 high | full width, min 64 high | working, success, conflict, failure, offline |
| TimetablePanel | full screen | full screen | day, week, empty, offline-closed |
| InfoPanel | full screen | full screen | with/without optional lines |

All sizes are minimums. Text wraps without shrinking below its specified size. No hover dependency. Keep all primary actions above the fold. Landscape only. Use logical start/end spacing and Compose RTL support.

## Spacing and typography
Tablet: 32 dp outer margins, 24 dp columns, 16 dp control gaps. Room 64 sp; message 40 sp; status 28 sp; actions 24 sp; body 20 sp; labels 16 sp.
Phone: 16 dp margins, 16 dp columns, 8 dp controls. Room 40 sp; message 32 sp; status 24 sp; actions 20 sp; body/labels 16 sp. In compact height reduce decorative dial and hide secondary agenda, never primary actions. Screen pixels 2340×1080 are not dp; use reported density and available Compose dimensions.

## Calendar contract
Google Workspace first; Microsoft 365 shares the UI. Revalidate room permission and calendar availability immediately before each write. Book begins now; length must fit before next event. Extend adds exactly 15 minutes with no overlap, and is offered only for meetings the panel created. End releases the current event only after confirmation, and only for panel-created meetings. Booking is connection-dependent and never queued. Use optimistic concurrency/provider conflict responses, then read the calendar back to confirm. Optional PIN must be validated by a trusted service, never stored as plaintext or validated on-device. Default: no PIN. Status information is last-known when offline, explicitly labelled.

Panel event title: Booked at panel; organizer omitted. Apply room privacy to every current/next/timetable event. No attendees, titles, notes or recurrence. Use room-selected 12/24-hour format and timezone.

## Book for later
Entry sits next to Timetable. Opens /room-booking/later as a full-screen 1920 × 1080 touch page; no keyboard. Review shell clearly labels the local simulation; bookings persist only in this browser tab's demo session and read back in the shared timetable. No provider writes.

- Date strip: exactly seven dates, today to +6. Today is the default; never allow a further date.
- Daily timeline: meetings and out-of-hours areas blocked, free gaps visible, start/end handles at least 56 × 72 px. Drag snaps to 5 minutes. Start hour/minute and end hour/minute steppers (72 × 72 px) update the same selection, with a live duration.
- Limits: 5 minutes minimum, 240 minutes maximum. Start cannot be in the past. Entire booking must fall inside room working hours, including room-local timezone and per-day closures supplied by the connected service. Demo hours are 08:00–18:00 on every date, not customer operating hours.
- Conflicts disable Confirm and show clashing meeting times. Private events show Reserved meeting; busy-only rooms show Busy everywhere. Nearest free slot retains duration, searching the selected day within working hours and not in the past. If none fits, disable that action.
- Confirm (minimum 340 × 96 px) rechecks permission, connectivity, working hours and latest calendar events, then asks for the same optional PIN as immediate booking. No PIN configured means no keypad. Recheck again after PIN before writing; handle provider concurrency atomically where supported, then read back. PIN keypad, attempt limit and lockout are shared with immediate booking.
- States: available selection, conflict, PIN, working, success, someone just booked it, not allowed, offline. Review's Conflict scenario simulates another booking arriving on Confirm; Offline and Permission removed simulate those failures. Never queue an offline booking.
- Cancel leaves the unfinished form; Done leaves success. Neither cancels an existing booking. Future bookings have no cancellation control on the panel; cancel in the calendar.

Android implementation must supply fresh room-local today/current time, per-day working hours and calendar data. The preview uses the same fixed sample date/time as the immediate booking page. Live PIN enforcement, permission checks and collision prevention require the connected booking service.

## PIN lockout
Three wrong PIN attempts lock the keypad for 60 seconds. The lockout screen says "Too many attempts. Try again in 1 minute." with a visible countdown; the keypad is disabled and resets on its own when the countdown ends. The demo PIN (1234) is for review only. The attempt counter and lockout are enforced by the server alongside PIN validation, so a device restart cannot bypass them.

## Appearance and accessibility
Preserve Meridian's open/busy/soon compositions and radial instrument. Light and dark follow the room time-of-day policy. Green Free; amber Starting soon; red Busy; always written text too. Semantic tokens in the web preview define light/dark contrast pairs and can accept customer status-colour overrides. Validate custom overrides to WCAG AA. Respect reduced motion and large-text settings; retain 56 dp targets at minimum.

## Assumptions
Four-digit PIN; demo code 1234 for review only; three attempts then a 60-second lockout. Booking success 4 seconds; errors, confirmation and PIN 20 seconds. Timetable and Information auto-close after 45 seconds without touch and refresh every 5 minutes while open. Timetable range is today plus 6 days; a limited connection shows today and tomorrow only. Current sample time is 13:30 on 4 November 2026 in Forum. Provider selector changes presentation only. The design review uses selectable light/dark rather than automatic time-of-day switching. Existing CMS library templates are unchanged; this touch variant is previewed separately for Android implementation. Live provider writes, real PIN verification and server-pushed permission changes are not implemented by this design task. The company logo arrives from room/workspace configuration; logo files themselves are managed outside the panel.
