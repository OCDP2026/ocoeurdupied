## Library rules
- Keep shared care descriptions and metadata helpers in a browser-safe content module, so pages remain consistent without a server dependency.
- Keep specialization education browser-safe and separate from scheduling rules; distinguish general guidance from medical red flags and diagnosis.
- Keep specialization artwork in a browser-safe image map, reusing approved service artwork; downloadable guides use CDN asset pointers.
- Resume legacy Drive anamneses only after audited clinical authorization and birth-date verification; retain original documents and full source text, with idempotent imports and optimistic writes.
- Import old Drive patient folders one at a time, admin-only, after name and birth-date confirmation against an existing booking.
- Merge dated legacy visit sub-folders once each, copying their photos into private clinical storage by path.
- Query public Health PRO only for doctor names through an authenticated team function; never invent missing contact fields.
- Dated off windows subtract time without replacing recurring hours; zone-scoped off windows affect matching home zones only, mirrored in locked SQL guards.
- Print archived financial PDFs through authenticated private storage downloads; never expose storage paths as public document links.

- Share the annual team date range with the mobile slot browser; fetch small date batches to preserve real availability without slow full-year calendar reads.
- Team calendar reads retain accessible sources with a partial-read warning; confirmation reads (freeSlots mode "confirm", listEvents/listEventsFresh) still fail closed, so no reservation is written on an incomplete read.
- Slot display (freeSlots mode "lookup", freeSlotsBatch) skips an unreadable iCal feed or holiday calendar, drops only the practitioner whose Google agenda is unreachable, fails if the central Google agenda is unreadable, and journals source and reason only in availability_source_errors, so one broken source cannot hide every date.
- Match patient identity through an authenticated exact name/birth-date lookup and a transaction-locked insert guard; return only authorized dossier references to prevent duplicates without exposing clinical records.
- Enforce claw toe-localisation in the shared podology validator and database triggers; reuse the same collapsible sections for standalone and booking-linked dossiers.

- Deduplicate live attributed Google copies; edit own/admin Google off periods with optimistic source checks, updating matching copies together without touching notes or iCal.
- Project dated and weekly off windows into the team agenda; mirror unscoped windows to Google with deterministic IDs after RLS saves, clear obsolete date/recurrence fields, retain retired rows for removal retries, and never write on reads or globally block zone-specific off periods.
- Search saved identities and provider reservations separately; create « Fiche à compléter » identities from Doctoranytime confirmation e-mails (idempotent per e-mail, name/birth-date dedupe) or when a team member saves photos on an unlinked agenda event (existing name/birth-date match linked first); never automatically on calendar reads.
- Preserve an entered house number when completing a street-only address suggestion.
- Read-only provider agenda events open their matching saved fiche (same Brussels start and practitioner, else full name in title) for editing; the event time itself stays managed by its source.
- Ma compta reads authorized bookings, accounts, and unlinked Google Agenda appointments for the chosen period; importing a calendar appointment uses the transaction-locked `import_calendar_care` RPC (own practitioner or admin, idempotent, no Google write-back) while counting only non-cancelled care marked performed and comparing matching Brussels periods with N-1.
- Forgotten care uses the authenticated create_completed_care operation at any date for the assigned practitioner or an admin; the local agenda updates without Google writes or email, with duplicate and single-chair guards retained.
- Forgotten-care creation writes booking/account atomically at any valid date, bypasses public availability only inside its authorized transaction, and does not mark future care performed.
- Unchanged time/place keeps a booking's stored length; 1 h/1 h 15 minimums apply only to new or moved slots, in saveTeamAppointment and the locked triggers.
- TimeTree batch imports run admin-only via the locked `import_timetree_booking` RPC (idempotent per patient/start/practitioner, grey/black rows excluded from accounting), store fetched or local photos under private `clinical-photos` without framing constraints, and preserve unreachable attachment URLs as clickable visit suivi links.
- Classify imports and accounting reads through accounting-review; persist explicit review/type overrides without merging clinical identities, and repeat authorized review before checkout or new financial documents so duplicates cannot bypass totals. Read logistical access_notes, never clinical notes/care in accounting projections.
