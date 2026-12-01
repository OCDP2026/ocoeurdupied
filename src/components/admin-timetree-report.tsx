import { AlertTriangle, CheckCircle2, ExternalLink, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TimeTreeRowImportResult } from "@/lib/timetree-import.functions";

export type TimeTreeImportSummary = {
  bookingsCreated: number;
  bookingsUpdated: number;
  cancelledIgnoredInAccounting: number;
  patientsCreated: number;
  patientsUpdated: number;
  photosAttachedFromUrls: number;
  photosAttachedFromFiles: number;
  rowsToVerify: TimeTreeRowImportResult[];
  fallbackUrlPhotos: { rowNumber: number; patientLabel: string; date: string; startTime: string; url: string; reason: string; bookingId: string | null }[];
  unmatchedLocalPhotos: { fileName: string; reason: string }[];
  failedLocalPhotos: { fileName: string; reason: string }[];
};

export function AdminTimeTreeReport({
  summary,
  onOpenDossier,
}: {
  summary: TimeTreeImportSummary;
  onOpenDossier: (bookingId: string) => void;
}) {
  const totalPhotos = summary.photosAttachedFromUrls + summary.photosAttachedFromFiles;
  const totalToCheck =
    summary.rowsToVerify.length +
    summary.unmatchedLocalPhotos.length +
    summary.failedLocalPhotos.length;

  return (
    <section className="grid gap-4 rounded-xl border border-border bg-card p-4" aria-label="Récapitulatif de fin d’import TimeTree">
      <div className="flex flex-wrap items-center gap-2">
        <CheckCircle2 className="size-5 text-primary" />
        <h4 className="text-base font-semibold">Récapitulatif de fin d’import</h4>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-lg border border-border bg-secondary/40 p-3">
          <p className="text-xs text-muted-foreground">Rendez-vous créés</p>
          <p className="text-2xl font-bold text-foreground">{summary.bookingsCreated}</p>
          {summary.bookingsUpdated > 0 && (
            <p className="text-xs text-muted-foreground">+ {summary.bookingsUpdated} déjà présent(s) complété(s)</p>
          )}
        </div>
        <div className="rounded-lg border border-border bg-secondary/40 p-3">
          <p className="text-xs text-muted-foreground">Annulés / lapins (hors compta)</p>
          <p className="text-2xl font-bold text-foreground">{summary.cancelledIgnoredInAccounting}</p>
          <p className="text-xs text-muted-foreground">Conservés dans l’historique</p>
        </div>
        <div className="rounded-lg border border-border bg-secondary/40 p-3">
          <p className="text-xs text-muted-foreground">Fiches patients</p>
          <p className="text-2xl font-bold text-foreground">
            {summary.patientsCreated} / {summary.patientsUpdated}
          </p>
          <p className="text-xs text-muted-foreground">Créées / Mises à jour</p>
        </div>
        <div className="rounded-lg border border-border bg-secondary/40 p-3">
          <p className="text-xs text-muted-foreground">Photos rattachées</p>
          <p className="text-2xl font-bold text-foreground">{totalPhotos}</p>
          <p className="text-xs text-muted-foreground">
            {summary.photosAttachedFromUrls} par lien · {summary.photosAttachedFromFiles} fichier(s)
          </p>
        </div>
        <div className="rounded-lg border border-border bg-secondary/40 p-3">
          <p className="text-xs text-muted-foreground">Éléments à vérifier</p>
          <p className="text-2xl font-bold text-foreground">{totalToCheck}</p>
          {summary.fallbackUrlPhotos.length > 0 && (
            <p className="text-xs text-muted-foreground">{summary.fallbackUrlPhotos.length} lien(s) gardé(s) dans le suivi</p>
          )}
        </div>
      </div>

      {summary.rowsToVerify.length > 0 && (
        <div className="grid gap-2 rounded-lg border border-border bg-muted/40 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <AlertTriangle className="size-4 text-primary" />
            Lignes à vérifier ({summary.rowsToVerify.length})
          </p>
          <ul className="grid gap-1.5 text-sm">
            {summary.rowsToVerify.map((r) => (
              <li key={`${r.rowNumber}-${r.date}-${r.startTime}`} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-1.5 last:border-b-0">
                <span>
                  <strong>Ligne {r.rowNumber}</strong> · {r.date} {r.startTime} · {r.patientLabel} · Praticienne : <strong>{r.practitioner}</strong>
                  {r.reviewReasons.length > 0 ? ` — ${r.reviewReasons.join(" ; ")}` : ""}
                </span>
                {r.bookingId && (
                  <Button type="button" variant="medicalOutline" size="sm" onClick={() => onOpenDossier(r.bookingId!)}>
                    Ouvrir la fiche
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {summary.fallbackUrlPhotos.length > 0 && (
        <div className="grid gap-2 rounded-lg border border-border bg-muted/40 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <ExternalLink className="size-4 text-primary" />
            Liens photos enregistrés dans le suivi du soin ({summary.fallbackUrlPhotos.length})
          </p>
          <p className="text-xs text-muted-foreground">
            Ces liens n’étaient pas téléchargeables automatiquement. Ils ont été conservés sous forme de liens cliquables dans le suivi du rendez-vous correspondant.
          </p>
          <ul className="grid gap-1.5 text-sm">
            {summary.fallbackUrlPhotos.map((item, idx) => (
              <li key={`${item.url}-${idx}`} className="flex flex-wrap items-center justify-between gap-2">
                <span className="break-all">
                  Ligne {item.rowNumber} · {item.date} {item.startTime} · {item.patientLabel} —{" "}
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                    Ouvrir la photo TimeTree ↗
                  </a>{" "}
                  <span className="text-xs text-muted-foreground">({item.reason})</span>
                </span>
                {item.bookingId && (
                  <Button type="button" variant="medicalOutline" size="sm" onClick={() => onOpenDossier(item.bookingId!)}>
                    Fiche
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(summary.unmatchedLocalPhotos.length > 0 || summary.failedLocalPhotos.length > 0) && (
        <div className="grid gap-2 rounded-lg border border-border bg-muted/40 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <ImageIcon className="size-4 text-primary" />
            Photos locales à vérifier ({summary.unmatchedLocalPhotos.length + summary.failedLocalPhotos.length})
          </p>
          <ul className="grid gap-1 text-sm">
            {[...summary.unmatchedLocalPhotos, ...summary.failedLocalPhotos].map((item, idx) => (
              <li key={`${item.fileName}-${idx}`}>
                <strong>{item.fileName}</strong> — {item.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}