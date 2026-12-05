import { Download } from "lucide-react";
import { Button } from "./ui/button";
import { csvCell } from "@/lib/accounting";
import type { MonthlyStatement } from "@/lib/accounting-statements";
import { downloadTeamBlob, exportTeamPdf } from "@/lib/team-exports";
import { useState } from "react";
const moneyFmt = new Intl.NumberFormat("fr-BE", { style: "currency", currency: "EUR" });
const money = (cents: number) => moneyFmt.format(cents / 100);
const monthLabel = (month: string) => new Intl.DateTimeFormat("fr-BE", { month: "long", year: "numeric" }).format(new Date(`${month}-15T12:00:00Z`));
const headers = ["Mois", "Praticienne", "Soins retenus", "Total brut EUR", "Commission 20 % EUR", "Part ÔCDP / Solde EUR", "Net EUR"];
export function AccountingMonthlyStatements({ rows }: { rows: MonthlyStatement[] }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  if (!rows.length) return null;
  return <section className="grid gap-3" aria-label="Relevés mensuels par praticienne">
    <h3 className="font-semibold">Relevés mensuels par praticienne</h3>
    <div className="accounting-statements-scroll" role="region" aria-label="Tableau des relevés mensuels" tabIndex={0}><table className="accounting-statements-table w-full text-left text-sm"><thead><tr>{["Mois / praticienne", "Soins retenus", "Total brut", "Part ÔCDP / Comm.", "Net", "Relevé"].map(h => <th className="border-b border-border p-2" key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map(row => {
        const key = `${row.month}-${row.practitioner}`;
        const cells = [monthLabel(row.month), row.practitioner, row.count, (row.gross / 100).toFixed(2), (row.cabinetFee / 100).toFixed(2), (row.commission / 100).toFixed(2), (row.net / 100).toFixed(2)];
        const hasOcdp = row.collectedByOcdp > 0;
        return <tr key={key}>
          <td className="border-b border-border p-2"><span className="block whitespace-nowrap">{monthLabel(row.month)}</span><strong className="accounting-import-prac" data-person={row.practitioner.toLowerCase()}>{row.practitioner}</strong></td>
          <td className="border-b border-border p-2">{row.count}</td>
          <td className="border-b border-border p-2 whitespace-nowrap">{money(row.gross)}</td>
          <td className="border-b border-border p-2 whitespace-nowrap">
            <span className="block font-medium">{money(row.commission)}</span>
            {hasOcdp && <small className="block text-[11px] text-muted-foreground">Comm. {money(row.cabinetFee)} · OCDP encaissé {money(row.collectedByOcdp)}</small>}
          </td>
          <td className="border-b border-border p-2 whitespace-nowrap">{money(row.net)}</td>
          <td className="border-b border-border p-2"><div className="flex gap-1"><Button variant="medicalOutline" size="sm" aria-label={`CSV ${row.practitioner} ${row.month}`} onClick={() => downloadTeamBlob(new Blob(["\uFEFF" + [headers, cells].map(r => r.map(csvCell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }), `releve-${key}.csv`)}><Download />CSV</Button><Button variant="medicalOutline" size="sm" disabled={Boolean(busy)} aria-label={`PDF ${row.practitioner} ${row.month}`} onClick={async () => { setBusy(key); setError(""); try { await exportTeamPdf(`Relevé ${row.practitioner} · ${monthLabel(row.month)}`, headers, [cells], `releve-${key}.pdf`); } catch { setError("Le relevé PDF n’a pas pu être téléchargé."); } finally { setBusy(""); } }}><Download />PDF</Button></div></td>
        </tr>;
      })}</tbody></table></div>
    {error && <p role="alert">{error}</p>}
  </section>;
}