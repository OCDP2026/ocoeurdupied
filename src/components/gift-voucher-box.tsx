import { Gift } from 'lucide-react';

export type GiftVoucherInfo = {
  number: string;
  session: number | null;
  total: number | null;
  reportUsed: boolean;
  medicalReport: boolean;
  balm: number | null;
  example: boolean;
};

/** Reads the gift-voucher markers written in the Google event title/description (e.g. "BON OCDP-2026-0007 (séance 2/3)"). */
export function parseGiftVoucher(...texts: Array<string | null | undefined>): GiftVoucherInfo | null {
  const text = texts.filter(Boolean).join('\n');
  const num = text.match(/\bBON\s+(?:CADEAU\s*:?\s*)?(OCDP-[A-Z0-9-]+)/i);
  if (!num) return null;
  const sess = text.match(/s[ée]ance\s+(\d+)\s*\/\s*(\d+)/i);
  const balm = text.match(/baume\s+daroua\s+[àa]\s+apporter\s*:\s*(\d+)/i);
  return {
    number: (num[1] ?? '').toUpperCase(),
    session: sess ? Number(sess[1]) : null,
    total: sess ? Number(sess[2]) : null,
    reportUsed: /REPORT\s+UTILIS[ÉE]/i.test(text),
    medicalReport: /REPORT\s+M[ÉE]DICAL/i.test(text),
    balm: balm ? Number(balm[1]) : null,
    example: /EXEMPLE/i.test(text),
  };
}

export function GiftVoucherBox({ info }: { info: GiftVoucherInfo }) {
  const remaining = info.session && info.total ? info.total - info.session : null;
  return (
    <section className="gift-voucher-box" aria-label="Bon cadeau" style={{ border: '2px solid var(--primary, #2e5e3e)', borderRadius: 12, padding: '10px 12px', margin: '8px 0', background: 'rgba(46,94,62,0.06)' }}>
      <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, margin: 0 }}>
        <Gift className="size-4" />Bon cadeau {info.number}{info.example ? ' (exemple)' : ''}
      </p>
      {info.session && info.total ? <p style={{ margin: '4px 0 0' }}>Séance {info.session} sur {info.total}{remaining !== null ? ` · encore ${remaining} après celle-ci` : ''}</p> : null}
      <p style={{ margin: '4px 0 0', fontWeight: 700 }}>Séance déjà payée : ne rien encaisser (45 minutes maximum).</p>
      {info.reportUsed ? <p style={{ margin: '4px 0 0', color: '#b45309' }}>⚠ Report déjà utilisé sur ce bon : un nouveau report ou une annulation à moins de 24 h = séance perdue.</p> : <p style={{ margin: '4px 0 0' }}>Report encore disponible (1 seul par bon, à plus de 24 h).</p>}
      {info.medicalReport ? <p style={{ margin: '4px 0 0' }}>Report médical noté (non décompté).</p> : null}
      {info.balm ? <p style={{ margin: '4px 0 0' }}>Baume Daroua à apporter : {info.balm} (40 € pièce, à encaisser).</p> : null}
      <p style={{ margin: '4px 0 0', fontSize: '0.85em', opacity: 0.8 }}>Après le soin : prévenir Sophie du statut (faite, reportée, perdue). {info.session === 1 && info.total && info.total > 1 ? 'Fixer les séances suivantes avec le patient avant de partir.' : ''}</p>
    </section>
  );
}
