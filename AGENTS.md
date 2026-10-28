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
- Use the root route for the shared header and footer, with separate French content routes for care, approach and contact, so each page has its own URL and metadata.
- Keep shared care descriptions and metadata helpers in a browser-safe content module, so pages remain consistent without a server dependency.
- Store all visual tokens and reusable page styles in the global stylesheet, and use the medical Button variants for calls to action.
- Only display verified business contact details; use the supplied public business page when direct contact details are unavailable.
- Share patient booking validation in a browser-safe schema and scheduling rules in booking-rules; persist consultation reasons in the existing care summary so the calendar and booking records stay consistent.
- Gate automatic confirmations in both the page and server until the team source calendar is verified complete; Google-only availability cannot safely confirm TimeTree-only appointments.
- Use a conservative home travel buffer until a distance-aware service is implemented; never claim fixed padding is route-based travel calculation.
