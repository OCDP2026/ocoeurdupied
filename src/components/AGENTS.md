## Team interaction rules
- GPS actions appear only in the appointment dialog opened from Agenda; pass that context explicitly rather than exposing them on patient lists.
- A practitioner-preview marker controls only visible Admin actions across navigation; never use it as authorization or impersonation.
- Keep successful appointment edits open long enough to read their detailed confirmation.
- Keep standalone patient editing independent of the latest booking status; editing a cancelled booking must never reactivate its slot.

- Reuse the authorized appointment editor for accounting actions; refresh both the accounting list and shared agenda after acknowledging success, so reassignment cannot erase confirmation.
- Every address field uses AddressSuggest (regional + OSM lookups, known addresses as presets), so all forms suggest from the first letters.
