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
- Reuse Care Compass clinical form steps and field model under anamnesis modules; persist booking-linked records through authenticated RLS with optimistic version checks, never through source IndexedDB or public Drive access.
- Monthly accounts are linked to bookings, explicitly marked performed, and editable only by active assigned practitioners or admins; CSV export neutralizes spreadsheet formulas.
- Booking audit entries are append-only trigger records; resolve authenticated actors from protected team membership, and tag patient actions only after validating their private token.
- Patient chat validation accepts AI SDK step-start and reasoning parts with their metadata so accumulated multi-turn messages remain valid without transcript storage.
- Patient AI uses AI Elements and a server-only streaming gateway with session-only messages; no transcript storage, so no patient history is retained by this application.
- Patient booking changes require a high-entropy private token stored only as a hash; reserve time ranges before narrowly patching Google events to preserve their existing notes and attachments.
- Keep cancellation amounts and 24-hour thresholds in the browser-safe cabinet policy module shared by the form, FAQ, regulations, AI context and server validation.
- Payments remain sandbox-only and independent from real calendar fulfillment until explicitly enabled; never confirm a real appointment from a test payment.
- Use the root route for the shared header and footer, with separate French content routes for care, approach and contact, so each page has its own URL and metadata.
- Keep shared care descriptions and metadata helpers in a browser-safe content module, so pages remain consistent without a server dependency.
- Keep specialization education browser-safe and separate from scheduling rules; distinguish general guidance from medical red flags and diagnosis.
- Keep specialization artwork in a browser-safe image map, reusing approved service artwork; downloadable guides use CDN asset pointers.
- Store all visual tokens and reusable page styles in the global stylesheet, and use the medical Button variants for calls to action.
- Only display verified business contact details; use the supplied public business page when direct contact details are unavailable.
- Share patient booking validation in a browser-safe schema and scheduling rules in booking-rules; persist consultation reasons in the existing care summary so the calendar and booking records stay consistent.
- Read the verified professional Google calendar and practitioner subcalendars before confirming; reserve database time ranges before calendar writes to prevent concurrent overlaps.
- Read private iCal feeds server-side alongside live Google API events; fail closed on unreadable feeds and never write projected iCal data back, preserving source attachments and messages. Keep private URLs only in encrypted secrets.
- Keep address validation and locality lookup browser-safe, storing the assembled address and logistics notes in the existing booking fields.
- Use location-specific fixed reservation blocks shared by page and server; never describe a fixed home allowance as route-based travel calculation.
- Keep individual scheduling logic in the browser-safe availability module and mirror its checks in transaction-locked booking triggers, so displayed slots and committed reservations obey the same constraints.
- Read and write clinical dossiers only through audited consent-aware SQL functions; logistical queries project explicitly granted columns so administration cannot read clinical data.
- Gate private team screens with TeamSecurity and database-enforced validated identity and active membership; invite accounts through an authorized server function, never expose public signup, so revoked accounts remain excluded.
- Upload clinical photos to the private clinical-photos bucket and persist storage paths, not embedded images or signed URLs, so photo access can expire and follow dossier permissions.
- The team install manifest never enables offline patient caching, so closing or revoking a session does not leave an offline dossier copy.
- Edit exact availability times in the existing authenticated window model; retain database conflict guards and test minute-level boundaries so planning edits cannot bypass booking constraints.
- Share the private workspace between admin and tools; practitioner selection filters data without impersonating accounts or bypassing clinical permissions.
- Delegate session persistence and token refresh to the generated auth client; do not add application age timers or MFA gates, while server-side validated identity, active membership and clinical consent checks preserve individual authorization.
- Export private activity from authenticated period queries and enforce a single cabinet chair in both slot calculations and transaction-locked booking guards.
- Create anamnesis records with a booking trigger and retain them after cancellation; financial PDFs use immutable numbered snapshots, authenticated account permissions and private storage, so archived documents remain reproducible.
- WhatsApp PDFs require manual attachment; financial email links use revocable hashed tokens, clinical links expire; managed emails have no attachments.
- Financial document generation accepts incomplete optional issuer details without inventing values or claiming verified fiscal compliance; receipt-only disclaimers must never appear on invoices.
- Archive daily clinical PDFs in limited-access Drive folders after audited authorization; immutable database revisions retain edits, caller permissions protect photos, initial copies use submitted identity only, and failed copies retry on reads/saves.
- Share address-first validation, next-slot selection and calendar contacts; copy moved events with notes/attachments and retain transparent originals.
- Preserve and rotate all eligible practitioner slots to avoid array-order bias; never advertise slots without a writable calendar.
- Invoice/receipt PDFs are copied into the same private patient Drive folder as the anamnesis (one file per document, replaced on re-render), so Drive mirrors archived financial documents without new permissions.
- The team agenda shows Google/iCal events read-only (practitioners see only their own), excluding app bookings by event id, so field-typed appointments are visible without being imported or rewritten.
- PDF documents embed the smoothed high-resolution logo from document-logo.server with its aspect ratio, never a remote fetch.
