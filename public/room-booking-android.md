# Lumina DXP — Android room-panel booking

## Screens
Preview: /room-booking. Select Atelier, Orbit or Meridian, light/dark, and each state. Retain all three themes. This preview uses local sample state, not calendar writes.

Free: 15/30/60 minute chips only when they fit; Book now. 20 minutes free offers only 15. Under 15 minutes: no booking. Starting soon: hide booking when less than 15 minutes remain. Busy: Extend 15 min and End early; back-to-back disables Extend and states next start. Booking disabled, outside hours and server-revoked permission: hide actions. Offline: retain last-known room status, mark calendar offline, no queue.

Working disables all booking actions. Success says Booked/Extended until the resulting time, or Meeting ended, then returns after 4 seconds. Conflict refreshes to the winning event and offers Dismiss. Failure offers Try again and Dismiss while retaining the status screen. Error, PIN and confirmation expire after 20 seconds. Do not let a late operation response reopen a dismissed screen; use operation IDs and cancel stale requests.

## Compose component list
| Component | Tablet dp | Phone dp | States |
|---|---|---|---|
| DurationChip | 104×64 | 88×56 | selected, enabled, omitted if too long |
| PrimaryAction | min 240×72 | min 200×56 | enabled, disabled, working |
| SecondaryAction | min 160×64 | min 128×56 | enabled, disabled |
| IconAction | 64×64 | 56×56 | enabled, focused |
| EndConfirmation | 480 wide, 32 inset | min(480, available width−32), 16 inset | Keep focused by default, End meeting |
| PinPad | 3 columns, 16 gaps; keys min 72×64 | 3 columns, 8 gaps; keys min 72×56 | empty, entered, wrong, working |
| InlineFeedback | full action-row width, min 88 high | full width, min 64 high | working, success, conflict, failure, offline |

All sizes are minimums. Text wraps without shrinking below its specified size. No hover dependency. Keep all primary actions above the fold. Landscape only. Use logical start/end spacing and Compose RTL support.

## Spacing and typography
Tablet: 32 dp outer margins, 24 dp columns, 16 dp control gaps. Room 64 sp; message 48 sp; status 28 sp; actions 24 sp; body 20 sp; labels 16 sp.
Phone: 16 dp margins, 16 dp columns, 8 dp controls. Room 40 sp; message 32 sp; status 24 sp; actions 20 sp; body/labels 16 sp. In compact height reduce decorative dial and hide secondary agenda, never primary actions. Screen pixels 2340×1080 are not dp; use reported density and available Compose dimensions.

## Calendar contract
Google Workspace first; Microsoft 365 shares the UI. Revalidate room permission and calendar availability immediately before each write. Book begins now; length must fit before next event. Extend adds exactly 15 minutes with no overlap. End releases the current event only after confirmation. Booking is connection-dependent and never queued. Use optimistic concurrency/provider conflict responses, then read the calendar back to confirm. Optional PIN must be validated by a trusted service, never stored as plaintext or validated on-device. Default: no PIN. Status information is last-known when offline, explicitly labelled.

Panel event title: Booked at panel; organizer omitted. Apply room privacy to every current/next/timetable event. No attendees, titles, notes, recurrence or future slot entry. Use room-selected 12/24-hour format and timezone.

## Appearance and accessibility
Preserve Atelier’s editorial split, Orbit’s radial instrument and Meridian’s open/busy/soon compositions. Light and dark follow the room time-of-day policy. Green Free; amber Starting soon; red Busy; always written text too. Semantic tokens in the web preview define light/dark contrast pairs and can accept customer status-colour overrides. Validate custom overrides to WCAG AA. Respect reduced motion and large-text settings; retain 56 dp targets at minimum.

## Assumptions
Four-digit PIN; demo code 1234 for review only. Booking success 4 seconds; errors, confirmation and PIN 20 seconds. Current sample time is 13:30 on 4 November 2026 in Forum. Provider selector changes presentation only. The design review uses selectable light/dark rather than automatic time-of-day switching. Existing CMS library templates are unchanged; this touch variant is previewed separately for Android implementation. Live provider writes, real PIN verification and server-pushed permission changes are not implemented by this design task.