<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Application rules
- Keep dated attendance separate from booking assignment.
- Store podology markers and AI validation metadata in each clinical visit; analyze anonymized photos through authenticated server-only Responses calls and preserve manual findings, because clinical review and historical exports must remain reproducible.
- Reuse Care Compass clinical form steps and field model under anamnesis modules; persist booking-linked records through authenticated RLS with optimistic version checks, never through source IndexedDB or public Drive access.
- Monthly accounts are linked to bookings, explicitly marked performed, and editable only by active assigned practitioners or admins; CSV export neutralizes spreadsheet formulas.
- Booking audit entries are append-only with protected actors and change reasons. Tag patient actions only after token validation; send one privacy-safe owner email per completed operation.
- Patient chat validation accepts AI SDK step-start and reasoning parts with their metadata so accumulated multi-turn messages remain valid without transcript storage.
- Patient AI uses AI Elements and a server-only streaming gateway with session-only messages; no transcript storage, so no patient history is retained by this application.
- Patient booking changes require a high-entropy private token stored only as a hash; reserve time ranges before narrowly patching Google events to preserve their existing notes and attachments.
- Keep cancellation amounts and 24-hour thresholds in the browser-safe cabinet policy module shared by the form, FAQ, regulations, AI context and server validation.
- Payments remain sandbox-only and independent from real calendar fulfillment until explicitly enabled; never confirm a real appointment from a test payment.
- Use the root route for the shared header and footer, with separate French content routes for care, approach and contact, so each page has its own URL and metadata.
- Store all visual tokens and reusable page styles in the global stylesheet, and use the medical Button variants for calls to action.
- Only display verified business contact details; use the supplied public business page when direct contact details are unavailable.
- Share patient booking validation in a browser-safe schema and scheduling rules in booking-rules; persist consultation reasons in the existing care summary so the calendar and booking records stay consistent.
- Read the verified professional Google calendar and practitioner subcalendars before confirming; reserve database time ranges before calendar writes to prevent concurrent overlaps.
- Read private iCal feeds server-side alongside live Google API events; fail closed on unreadable feeds and never write projected iCal data back, preserving source attachments and messages. Keep private URLs only in encrypted secrets.
- Keep address validation and locality lookup browser-safe, storing the assembled address and logistics notes in the existing booking fields.
- Use location-specific fixed reservation blocks shared by page and server; never describe a fixed home allowance as route-based travel calculation.
- Keep individual scheduling logic in the browser-safe availability module and mirror its checks in transaction-locked booking triggers, so displayed slots and committed reservations obey the same constraints.
- Scope clinical access to active admins or the assigned practitioner in database functions and policies; keep logistical projections separate to avoid clinical disclosure.
- Gate private team screens with TeamSecurity and database-enforced validated identity and active membership; invite accounts through an authorized server function, never expose public signup, so revoked accounts remain excluded.
- Upload clinical photos to the private clinical-photos bucket and persist storage paths, not embedded images or signed URLs, so photo access can expire and follow dossier permissions.
- The team install manifest never enables offline patient caching, so closing or revoking a session does not leave an offline dossier copy.
- Edit exact availability times in the existing authenticated window model; retain database conflict guards and test minute-level boundaries so planning edits cannot bypass booking constraints.
- Share admin/tools; practitioner views filter authorized data, never impersonate. Back closes panels within the private workspace.
- Delegate session persistence and token refresh to the generated auth client; do not add application age timers or MFA gates, while server-side validated identity, active membership and clinical consent checks preserve individual authorization.
- Export private activity from authenticated period queries and enforce a single cabinet chair in both slot calculations and transaction-locked booking guards.
- Create anamnesis records with a booking trigger and retain them after cancellation; financial PDFs use immutable numbered snapshots, authenticated account permissions and private storage, so archived documents remain reproducible.
- WhatsApp opens a prefilled message with the revocable document link; financial email links use revocable hashed tokens, clinical links expire; managed emails have no attachments.
- Financial document generation accepts incomplete optional issuer details without inventing values or claiming verified fiscal compliance; receipt-only disclaimers must never appear on invoices.
- Archive daily clinical PDFs in limited-access Drive folders after audited authorization; immutable database revisions retain edits, caller permissions protect photos, initial copies use submitted identity only, and failed copies retry on reads/saves.
- Share location/address validation and real slots; private Drive links use booking identity. Preserve notes/attachments when moving events.
- Preserve and rotate all eligible practitioner slots to avoid array-order bias; never advertise slots without a writable calendar.
- Financial PDFs mirror into the patient's private Drive folder, one file per document; embed the local HD logo, never fetch it.
- No iCal edits/dossier imports; own/admin reassign Google bookings (same time, audited); own/admin edit Google off.
- Patient payment history uses RLS reads; absent accounts mean no payment.
- Admin-only booking override skips zone/hour/day-off, travel margins and (temporarily, client request) practitioner care overlap, never cabinet capacity; locked triggers validate the caller before any early return.

- Use batched, verified annual slots for team planning; see src/lib/AGENTS.md.
- Keep photo-stage limits and finding-localisation prompts in the browser-safe podology module; share the same regional controls across standalone and booking-linked dossiers to keep both forms consistent.
- Persist photo view labels and dated consent per visit, with authenticated database attribution, so historical PDFs preserve photo authorization.
- Build patient photo galleries from authorized visit photos without duplicating storage; filter by actual capture date, never upload date, and leave unknown historical capture dates empty.
- Validate each clinical photo before adding or replacing it through an authenticated server-only vision call; reject uncertain content and preserve the previous image on failure, so irrelevant uploads never enter the form.
- Download team clinical photos through authenticated storage reads, never signed bearer URLs, so each read checks current dossier access.
- Verify patient email ownership with a hashed single-use expiring proof before booking lookup; bind test checkout retrieval to a hashed expiring HttpOnly browser proof, so public inputs cannot select private operations.
- Group patient visit navigation by exact name and birth date, read every source through audited clinical authorization, and edit/export each source booking without copying its history.
- Search known patients across saved standalone identities and all booking dates, retaining assignment-scoped reads so newly saved patients remain selectable before a first appointment.
- Reuse locality lookup, real slots and patient quick actions across team views; keep practitioner-scoped availability.
- Existing appointments keep their stored length while time and place are unchanged; the 1 h/1 h 15 minimum applies only to new or moved slots, in server checks and locked triggers.
- Address fields use the shared AddressSuggest (regional + OSM lookups, known addresses as presets) so every form suggests from the first letters.
