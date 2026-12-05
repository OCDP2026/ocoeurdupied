import { useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, FileSpreadsheet, ImagePlus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  matchLocalPhotosToRows,
  parsePhotoFileName,
  parseTimeTreeCsv,
  parseTimeTreeMatrix,
  type LocalPhotoMatchTarget,
  type TimeTreeParsedRow,
  type TimeTreePractitioner,
} from "@/lib/timetree-import";
import {
  attachTimeTreeLocalPhotos,
  importTimeTreeBatch,
  lookupBookingsForPhotoDates,
} from "@/lib/timetree-import.functions";
import { AdminTimeTreeReport, type TimeTreeImportSummary } from "./admin-timetree-report";
import { validationOptions, type AccountingValidation } from "@/lib/accounting-review";
import { defaultAccount } from "@/lib/accounting";

const CSV_TEMPLATE =
  "Date;Heure;Praticienne;Statut;Couleur_TimeTree;Nom;Prenom;Date_naissance;Adresse;Commentaires;Fichiers_photos\n" +
  "2025-03-12;09:00;;;Mauve;Dupont;Marie;1965-04-20;Rue Exemple 10, 1860 Meise;Soin complet;https://attachments.timetreeapp.com/exemple1.jpg\n" +
  "2025-03-12;10:30;;;Jaune;Martin;Jean;;Cabinet;Premier soin;\n" +
  "2025-03-13;14:00;Peggy;;Gris;Lambert;Paul;;;Annulé dernière minute;\n";

function dotClass(prac: TimeTreePractitioner): string {
  if (prac === "Lucie") return "bg-[var(--tt-lucie-bar)]";
  if (prac === "Peggy") return "bg-[var(--tt-peggy-bar)]";
  if (prac === "Sophie") return "bg-[var(--tt-sophie-bar)]";
  return "bg-muted-foreground";
}

async function readSpreadsheetRows(file: File): Promise<TimeTreeParsedRow[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const ExcelJS = await import("exceljs");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const sheet = wb.worksheets[0];
    if (!sheet) return [];
    const matrix: unknown[][] = [];
    sheet.eachRow((row) => {
      const values = Array.isArray(row.values) ? row.values.slice(1) : [];
      matrix.push(
        values.map((cell) => {
          if (cell && typeof cell === "object" && "text" in cell) return (cell as { text: string }).text;
          if (cell && typeof cell === "object" && "result" in cell) return (cell as { result: unknown }).result;
          return cell;
        }),
      );
    });
    return parseTimeTreeMatrix(matrix);
  }
  return parseTimeTreeCsv(await file.text());
}

export function AdminTimeTreeImport({
  onImported,
  onOpenDossier,
}: {
  onImported: () => void;
  onOpenDossier: (bookingId: string) => void;
}) {
  const runBatch = useServerFn(importTimeTreeBatch);
  const attachLocal = useServerFn(attachTimeTreeLocalPhotos);
  const lookupDates = useServerFn(lookupBookingsForPhotoDates);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [csvName, setCsvName] = useState("");
  const [rows, setRows] = useState<TimeTreeParsedRow[]>([]);
  const [localFiles, setLocalFiles] = useState<File[]>([]);
  const [photoStage, setPhotoStage] = useState<"avant" | "apres">("avant");
  const [photoSide, setPhotoSide] = useState<"libre" | "gauche" | "droit">("libre");
  const [dateBookings, setDateBookings] = useState<{ bookingId: string; date: string; startTime: string; lastName: string; firstName: string; practitioner: string; status: string }[]>([]);
  const [manualBookingId, setManualBookingId] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<TimeTreeImportSummary | null>(null);
  const [draggingCsv, setDraggingCsv] = useState(false);
  const [draggingPhotos, setDraggingPhotos] = useState(false);

  const validRows = useMemo(() => rows.filter((r) => r.valid), [rows]);
  const photoTargets: LocalPhotoMatchTarget[] = useMemo(
    () =>
      validRows.map((r) => ({
        key: `row-${r.rowNumber}`,
        date: r.date,
        startTime: r.startTime,
        lastName: r.lastName,
        firstName: r.firstName,
        photoFileNames: r.photoFileNames,
      })),
    [validRows],
  );

  const localMatchPreview = useMemo(() => {
    if (!localFiles.length || !photoTargets.length) return { matched: [], unmatched: [] };
    return matchLocalPhotosToRows(localFiles.map((f) => f.name), photoTargets);
  }, [localFiles, photoTargets]);

  const previewStats = useMemo(() => {
    const cancelled = validRows.filter((r) => r.status === "cancelled").length;
    const review = rows.filter((r) => r.needsReview || !r.valid).length;
    const urlCount = validRows.reduce((n, r) => n + r.photoUrls.length, 0);
    return { confirmed: validRows.length - cancelled, cancelled, review, urlCount };
  }, [rows, validRows]);

  const handleCsvFile = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setSummary(null);
    try {
      const parsed = await readSpreadsheetRows(file);
      if (!parsed.length) {
        setError("Aucune ligne TimeTree reconnue. Vérifiez les colonnes (Date, Heure, Praticienne, Statut, Couleur_TimeTree, Nom, Prenom…).");
        return;
      }
      setCsvName(file.name);
      setRows(parsed);
    } catch {
      setError("Impossible de lire ce fichier. Utilisez un fichier CSV ou Excel (.xlsx).");
    }
  };

  const fileBrusselsDate = (file: File): { date: string; time: string; takenAt: string } | null => {
    const parsed = parsePhotoFileName(file.name);
    if (parsed.date) {
      const time = parsed.time ?? "09:00";
      return { date: parsed.date, time, takenAt: `${parsed.date}T${time}` };
    }
    if (typeof file.lastModified === "number" && Number.isFinite(file.lastModified) && file.lastModified > Date.UTC(2010, 0, 1)) {
      const d = new Date(file.lastModified);
      const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(d);
      const time = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit" }).format(d).replace("h", ":");
      return { date, time, takenAt: d.toISOString() };
    }
    return null;
  };

  const addLocalFiles = (incoming: FileList | File[]) => {
    const accepted = [...incoming].filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f.name));
    if (!accepted.length) return;
    setError("");
    setSummary(null);
    setLocalFiles((prev) => {
      const seen = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const merged = [...prev, ...accepted.filter((f) => !seen.has(`${f.name}-${f.size}`))];
      const dates = [...new Set(merged.map((f) => fileBrusselsDate(f)?.date).filter((d): d is string => Boolean(d)))];
      if (dates.length && !rows.length) {
        void lookupDates({ data: { dates } }).then((found) => setDateBookings(found)).catch(() => {});
      }
      return merged;
    });
  };

  const setRowPractitioner = (rowNumber: number, practitioner: TimeTreePractitioner) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.rowNumber !== rowNumber) return r;
        const reasons = practitioner === "À vérifier"
          ? r.reviewReasons
          : r.reviewReasons.filter((txt) => !txt.toLowerCase().includes("praticienne"));
        return { ...r, practitioner, reviewReasons: reasons, needsReview: reasons.length > 0 };
      }),
    );
  };

  const downloadTemplate = () => {
    const blob = new Blob([`\uFEFF${CSV_TEMPLATE}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "modele-import-timetree.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const uploadLocalPhotoList = async (
    pairs: { file: File; bookingId: string; takenAt: string }[],
  ): Promise<{ attached: number; failed: { fileName: string; reason: string }[] }> => {
    const byBooking = new Map<string, { id: string; storagePath: string; takenAt: string; title: string }[]>();
    const failed: { fileName: string; reason: string }[] = [];

    for (let i = 0; i < pairs.length; i++) {
      const { file, bookingId, takenAt } = pairs[i]!;
      setProgress(`Envoi des photos locales : ${i + 1} / ${pairs.length}…`);
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
      const id = `ttl-${crypto.randomUUID().slice(0, 10)}`;
      const storagePath = `${bookingId}/${id}.${ext}`;
      const upload = await supabase.storage
        .from("clinical-photos")
        .upload(storagePath, file, { contentType: file.type || "image/jpeg", upsert: false });
      if (upload.error) {
        failed.push({ fileName: file.name, reason: "Envoi vers le stockage refusé" });
        continue;
      }
      const list = byBooking.get(bookingId) ?? [];
      list.push({ id, storagePath, takenAt, title: `TimeTree — ${file.name}` });
      byBooking.set(bookingId, list);
    }

    let attached = 0;
    for (const [bookingId, photos] of byBooking.entries()) {
      try {
        const res = await attachLocal({ data: { bookingId, stage: photoStage, side: photoSide, photos } });
        attached += res.photosAdded;
      } catch {
        for (const p of photos) failed.push({ fileName: p.title, reason: "Rattachement au dossier impossible" });
      }
    }
    return { attached, failed };
  };

  const handleRunImport = async () => {
    if (!validRows.length && !localFiles.length) return;
    setBusy(true);
    setError("");
    setSummary(null);
    const nextSummary: TimeTreeImportSummary = {
      bookingsCreated: 0,
      bookingsUpdated: 0,
      cancelledIgnoredInAccounting: 0,
      patientsCreated: 0,
      patientsUpdated: 0,
      photosAttachedFromUrls: 0,
      photosAttachedFromFiles: 0,
      rowsToVerify: [],
      fallbackUrlPhotos: [],
      unmatchedLocalPhotos: [],
      failedLocalPhotos: [],
    };

    try {
      const importedTargets: (LocalPhotoMatchTarget & { bookingId: string; takenAt: string })[] = [];
      const CHUNK = 8;

      for (let i = 0; i < validRows.length; i += CHUNK) {
        const chunk = validRows.slice(i, i + CHUNK);
        setProgress(`Import des rendez-vous : ${Math.min(i + chunk.length, validRows.length)} / ${validRows.length}…`);
        const res = await runBatch({
          data: {
            rows: chunk.map((r) => ({
              rowNumber: r.rowNumber,
              date: r.date,
              startTime: r.startTime,
              startsAtIso: r.startsAtIso,
              endsAtIso: r.endsAtIso,
              takenAtLocal: r.takenAtLocal,
              practitioner: r.practitioner,
              status: r.status,
              location: r.location,
              lastName: r.lastName,
              firstName: r.firstName,
              birthDate: r.birthDate,
              address: r.address,
              sector: r.sector,
              phone: r.phone,
              email: r.email,
              comments: r.comments,
              referral: r.referral,
              amountCents: r.amountCents,
              validationStatus: r.validationStatus,
              reviewManual: Boolean(r.reviewManual),
              commissionPercent: r.commissionPercent,
              photoUrls: r.photoUrls,
              needsReview: r.needsReview,
              reviewReasons: r.reviewReasons,
            })),
          },
        });

        for (const item of res.results) {
          const src = chunk.find((c) => c.rowNumber === item.rowNumber);
          if (item.ok && item.bookingId) {
            if (item.bookingCreated) nextSummary.bookingsCreated++;
            else nextSummary.bookingsUpdated++;
            if (item.status === "cancelled") nextSummary.cancelledIgnoredInAccounting++;
            if (item.patientAction === "created") nextSummary.patientsCreated++;
            else if (item.patientAction === "updated") nextSummary.patientsUpdated++;
            nextSummary.photosAttachedFromUrls += item.photosAttached;
            importedTargets.push({
              key: `booking-${item.bookingId}`,
              bookingId: item.bookingId,
              date: item.date,
              startTime: item.startTime,
              takenAt: `${item.date}T${item.startTime}`,
              lastName: src?.lastName ?? "",
              firstName: src?.firstName ?? "",
              photoFileNames: src?.photoFileNames ?? [],
            });
          }
          for (const fb of item.photoFallbackLinks) {
            nextSummary.fallbackUrlPhotos.push({
              rowNumber: item.rowNumber,
              patientLabel: item.patientLabel,
              date: item.date,
              startTime: item.startTime,
              url: fb.url,
              reason: fb.reason,
              bookingId: item.bookingId,
            });
          }
          if (!item.ok || item.needsReview) nextSummary.rowsToVerify.push(item);
        }
      }

      for (const bad of rows.filter((r) => !r.valid)) {
        nextSummary.rowsToVerify.push({
          rowNumber: bad.rowNumber,
          ok: false,
          bookingId: null,
          bookingCreated: false,
          patientAction: "none",
          status: bad.status,
          practitioner: bad.practitioner,
          patientLabel: `${bad.lastName} ${bad.firstName}`.trim() || "Patient inconnu",
          date: bad.date || "—",
          startTime: bad.startTime,
          photosAttached: 0,
          photoFallbackLinks: [],
          needsReview: true,
          reviewReasons: bad.reviewReasons,
          error: bad.error,
        });
      }

      if (localFiles.length > 0) {
        let allTargets = [...importedTargets];
        if (!allTargets.length) {
          setProgress("Recherche des rendez-vous correspondants aux photos…");
          const dates = localFiles
            .map((f) => fileBrusselsDate(f)?.date)
            .filter((d): d is string => Boolean(d));
          if (dates.length) {
            const found = await lookupDates({ data: { dates } });
            allTargets = found.map((b) => ({
              key: `booking-${b.bookingId}`,
              bookingId: b.bookingId,
              date: b.date,
              startTime: b.startTime,
              takenAt: `${b.date}T${b.startTime}`,
              lastName: b.lastName,
              firstName: b.firstName,
            }));
          }
        }
        const uploadPairs: { file: File; bookingId: string; takenAt: string }[] = [];
        if (manualBookingId) {
          for (const file of localFiles) {
            const meta = fileBrusselsDate(file);
            uploadPairs.push({ file, bookingId: manualBookingId, takenAt: meta?.takenAt ?? new Date().toISOString() });
          }
        } else {
          const match = matchLocalPhotosToRows(localFiles.map((f) => f.name), allTargets);
          nextSummary.unmatchedLocalPhotos = match.unmatched.map((u) => ({ fileName: u.fileName, reason: u.reason }));
          const targetByKey = new Map(allTargets.map((t) => [t.key, t]));
          for (const m of match.matched) {
            const t = targetByKey.get(m.targetKey);
            const file = localFiles[m.fileIndex];
            if (t && file) {
              const meta = fileBrusselsDate(file);
              uploadPairs.push({ file, bookingId: t.bookingId, takenAt: meta?.takenAt ?? t.takenAt });
            }
          }
        }
        if (uploadPairs.length) {
          const uploaded = await uploadLocalPhotoList(uploadPairs);
          nextSummary.photosAttachedFromFiles = uploaded.attached;
          nextSummary.failedLocalPhotos = uploaded.failed;
        }
      }

      setSummary(nextSummary);
      onImported();
    } catch (e) {
      setError(e instanceof Error ? e.message : "L’import TimeTree a rencontré une erreur.");
    } finally {
      setBusy(false);
      setProgress("");
    }
  };

  return (
    <section className="grid gap-4 rounded-2xl border border-border bg-card p-5" aria-label="Import par lot TimeTree">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h3 className="text-xl font-semibold">Import par lot TimeTree (Admin)</h3>
          <p className="text-sm text-muted-foreground">
            Importez vos rendez-vous TimeTree (2025 ou toute autre année), les fiches patients et les photos en une fois.
            Mauve = Lucie · Jaune = Peggy · Bleu = Sophie · Gris/Noir = Annulé / Lapin (exclu de la compta et des 20 %).
          </p>
        </div>
        <Button type="button" variant="medicalOutline" size="sm" onClick={downloadTemplate}>
          <Download className="size-4" />
          Télécharger un modèle CSV
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Drop zone 1: CSV / Excel */}
        <div
          role="region"
          aria-label="Importer un fichier CSV ou Excel TimeTree"
          onDragOver={(e) => { e.preventDefault(); setDraggingCsv(true); }}
          onDragLeave={() => setDraggingCsv(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDraggingCsv(false);
            void handleCsvFile(e.dataTransfer.files[0]);
          }}
          className={`grid gap-2 rounded-xl border-2 border-dashed p-5 text-center transition-colors ${draggingCsv ? "border-primary bg-primary/5" : "border-border bg-secondary/30"}`}
        >
          <FileSpreadsheet className="mx-auto size-7 text-primary" />
          <p className="font-semibold">1. Tableau des rendez-vous (CSV ou Excel)</p>
          <p className="text-xs text-muted-foreground">
            Colonnes reconnues : Date, Heure, Praticienne, Statut, Couleur_TimeTree, Nom, Prenom, Date_naissance, Adresse, Commentaires, Fichiers_photos (URLs TimeTree séparées par « ; »).
          </p>
          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,.xlsx,.xls,text/csv"
            className="hidden"
            onChange={(e) => { void handleCsvFile(e.target.files?.[0]); e.target.value = ""; }}
          />
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button type="button" variant="medicalOutline" size="sm" onClick={() => csvInputRef.current?.click()}>
              <Upload className="size-4" />
              {csvName ? "Changer le fichier CSV / Excel" : "Sélectionner un fichier CSV / Excel"}
            </Button>
            {rows.length > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={() => { setRows([]); setCsvName(""); setSummary(null); }}>
                <Trash2 className="size-4" />
                Vider
              </Button>
            )}
          </div>
          {csvName && <p className="text-xs font-medium text-primary">Fichier chargé : {csvName} ({rows.length} ligne(s))</p>}
        </div>

        {/* Drop zone 2: Local photos */}
        <div
          role="region"
          aria-label="Importer un lot de photos locales TimeTree"
          onDragOver={(e) => { e.preventDefault(); setDraggingPhotos(true); }}
          onDragLeave={() => setDraggingPhotos(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDraggingPhotos(false);
            addLocalFiles(e.dataTransfer.files);
          }}
          className={`grid gap-2 rounded-xl border-2 border-dashed p-5 text-center transition-colors ${draggingPhotos ? "border-primary bg-primary/5" : "border-border bg-secondary/30"}`}
        >
          <ImagePlus className="mx-auto size-7 text-primary" />
          <p className="font-semibold">2. Lot de photos locales (facultatif)</p>
          <p className="text-xs text-muted-foreground">
            Si vos photos ne sont pas déjà en liens dans le CSV, glissez-les ici (ex. 2025-04-12_09h00_DUPONT-Marie_1.jpg). Tout cadrage d’origine TimeTree est accepté.
          </p>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*,.heic,.heif"
            multiple
            className="hidden"
            onChange={(e) => { if (e.target.files) addLocalFiles(e.target.files); e.target.value = ""; }}
          />
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button type="button" variant="medicalOutline" size="sm" onClick={() => photoInputRef.current?.click()}>
              <ImagePlus className="size-4" />
              Sélectionner des photos
            </Button>
            {localFiles.length > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={() => { setLocalFiles([]); setDateBookings([]); setManualBookingId(""); setSummary(null); }}>
                <Trash2 className="size-4" />
                Retirer ({localFiles.length})
              </Button>
            )}
          </div>
          {localFiles.length > 0 && (
            <div className="grid gap-2 pt-1 text-left">
              <p className="text-center text-xs font-medium text-primary">
                {localFiles.length} photo(s) prête(s)
                {photoTargets.length > 0 && ` · ${localMatchPreview.matched.length} associée(s) au CSV`}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <label className="grid gap-1 text-[11px] font-medium">
                  Étape
                  <select className="input h-9 text-xs" value={photoStage} onChange={(e) => setPhotoStage(e.target.value === "apres" ? "apres" : "avant")}>
                    <option value="avant">Avant le soin</option>
                    <option value="apres">Après le soin</option>
                  </select>
                </label>
                <label className="grid gap-1 text-[11px] font-medium">
                  Pied
                  <select className="input h-9 text-xs" value={photoSide} onChange={(e) => setPhotoSide(e.target.value === "gauche" ? "gauche" : e.target.value === "droit" ? "droit" : "libre")}>
                    <option value="libre">Libre</option>
                    <option value="gauche">Pied gauche</option>
                    <option value="droit">Pied droit</option>
                  </select>
                </label>
              </div>
              {!rows.length && dateBookings.length > 0 && (
                <label className="grid gap-1 text-[11px] font-medium">
                  Rendez-vous cible (facultatif si le nom est dans le fichier)
                  <select className="input h-9 text-xs" value={manualBookingId} onChange={(e) => setManualBookingId(e.target.value)}>
                    <option value="">Association automatique par date / nom</option>
                    {dateBookings.map((b) => (
                      <option key={b.bookingId} value={b.bookingId}>
                        {b.date} · {b.startTime} — {b.lastName.toUpperCase()} {b.firstName} ({b.practitioner})
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
        </div>
      </div>

      {rows.length > 0 && (
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-secondary px-3 py-1 font-medium">Confirmés : {previewStats.confirmed}</span>
            <span className="rounded-full bg-secondary px-3 py-1 font-medium">Annulés / lapins : {previewStats.cancelled}</span>
            <span className="rounded-full bg-secondary px-3 py-1 font-medium">Liens photos TimeTree : {previewStats.urlCount}</span>
            {previewStats.review > 0 && (
              <span className="rounded-full bg-primary/15 px-3 py-1 font-semibold text-primary">À vérifier : {previewStats.review}</span>
            )}
          </div>

          <div className="max-h-96 overflow-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-secondary text-foreground">
                <tr>
                  <th className="p-2">Ligne</th>
                  <th className="p-2">Date & heure</th>
                  <th className="p-2">Praticienne</th>
                  <th className="p-2">Statut</th>
                  <th className="p-2">Patient</th>
                  <th className="p-2">Lieu / Adresse</th>
                  <th className="p-2">Tarif (€)</th>
                  <th className="p-2">Commission (%)</th>
                  <th className="p-2">Photos</th>
                  <th className="p-2">Contrôle</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const matchedLocal = localMatchPreview.matched.filter((m) => m.targetKey === `row-${r.rowNumber}`).length;
                  return (
                    <tr key={r.rowNumber} className="border-t border-border">
                      <td className="p-2 text-muted-foreground">{r.rowNumber}</td>
                      <td className="p-2 whitespace-nowrap">{r.date || "—"} · {r.startTime}</td>
                      <td className="p-2 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-block size-2.5 rounded-full ${dotClass(r.practitioner)}`} />
                          <select
                            aria-label={`Praticienne ligne ${r.rowNumber}`}
                            value={r.practitioner}
                            onChange={(e) => setRowPractitioner(r.rowNumber, e.target.value as TimeTreePractitioner)}
                            className="rounded border border-border bg-background px-1.5 py-0.5 text-xs"
                          >
                            <option value="Peggy">Peggy</option>
                            <option value="Lucie">Lucie</option>
                            <option value="Sophie">Sophie</option>
                            <option value="À vérifier">À vérifier</option>
                          </select>
                        </div>
                      </td>
                      <td className="p-2 whitespace-nowrap">
                        <select aria-label={`Validation ligne ${r.rowNumber}`} className="input min-w-28" value={r.validationStatus} disabled={busy || r.status === "cancelled"} onChange={e => setRows(prev => prev.map(row => row.rowNumber === r.rowNumber ? { ...row, validationStatus: e.target.value as AccountingValidation, reviewManual: true } : row))}>{validationOptions.map(v => <option key={v}>{v}</option>)}</select>
                        {r.status === "cancelled" && <span className="text-muted-foreground">Annulé / Lapin</span>}
                      </td>
                      <td className="p-2">
                        {`${r.lastName} ${r.firstName}`.trim() || <span className="text-muted-foreground">À compléter</span>}
                        {r.birthDate && <span className="block text-[11px] text-muted-foreground">Né(e) {r.birthDate}</span>}
                      </td>
                      <td className="p-2"><select className="input min-w-28" aria-label={`Type de soin ligne ${r.rowNumber}`} value={r.location} disabled={busy} onChange={e => { const location: "cabinet" | "domicile" = e.target.value === "domicile" ? "domicile" : "cabinet"; setRows(prev => prev.map(row => row.rowNumber === r.rowNumber ? { ...row, location, amountCents: row.status === "cancelled" ? 0 : defaultAccount(location, row.startsAtIso).amount_cents } : row)); }}><option value="cabinet">Cabinet</option><option value="domicile">Domicile</option></select><span className="block max-w-48 truncate">{r.address}</span></td>
                      <td className="p-2"><input type="number" className="input w-24" min="0" step="0.01" aria-label={`Tarif ligne ${r.rowNumber}`} value={r.amountCents / 100} disabled={busy} onChange={e => setRows(prev => prev.map(row => row.rowNumber === r.rowNumber ? { ...row, amountCents: Math.max(0, Math.round(Number(e.target.value) * 100)) } : row))} /></td>
                      <td className="p-2"><input type="number" className="input w-20" min="0" max="100" step="0.01" aria-label={`Commission ligne ${r.rowNumber}`} value={r.commissionPercent} disabled={busy} onChange={e => setRows(prev => prev.map(row => row.rowNumber === r.rowNumber ? { ...row, commissionPercent: Math.max(0, Math.min(100, Number(e.target.value))) } : row))} /></td>
                      <td className="p-2 whitespace-nowrap">
                        {r.photoUrls.length > 0 && <span>{r.photoUrls.length} lien(s)</span>}
                        {r.photoUrls.length > 0 && matchedLocal > 0 && " + "}
                        {matchedLocal > 0 && <span>{matchedLocal} fichier(s)</span>}
                        {r.photoUrls.length === 0 && matchedLocal === 0 && <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="p-2">
                        {r.needsReview || !r.valid ? (
                          <span className="font-medium text-primary">{r.reviewReasons.join(" · ") || r.error}</span>
                        ) : (
                          <span className="text-muted-foreground">Prêt</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      {progress && <p role="status" className="text-sm font-medium text-primary">{progress}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="medical"
          disabled={busy || (!validRows.length && !localFiles.length)}
          onClick={() => void handleRunImport()}
        >
          {busy ? "Import en cours…" : `Lancer l’import${validRows.length ? ` (${validRows.length} rendez-vous)` : localFiles.length ? ` (${localFiles.length} photo(s))` : ""}`}
        </Button>
        {rows.length > 0 && !busy && (
          <span className="text-xs text-muted-foreground">
            Les rendez-vous déjà importés à la même date, heure et identité sont complétés sans créer de doublon.
          </span>
        )}
      </div>

      {summary && <AdminTimeTreeReport summary={summary} onOpenDossier={onOpenDossier} />}
    </section>
  );
}