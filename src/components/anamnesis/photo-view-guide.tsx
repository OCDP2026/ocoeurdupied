const shortLabels = ['Avant-pied', 'Talons', 'Dessus', 'Dessous', 'Profil médial', 'Profil latéral', 'Complém. 1', 'Complém. 2'];
const fullLabels = ['Vue antérieure — avant-pied', 'Vue postérieure — talons', 'Vue dorsale — dessus', 'Vue plantaire — dessous', 'Profil médial', 'Profil latéral', 'Vue complémentaire 1', 'Vue complémentaire 2'];
export function photoViewFoot(slot: number): 'gauche' | 'droit' { return slot < 8 ? 'gauche' : 'droit'; }
export function photoViewShortLabel(slot: number) { return shortLabels[slot % 8] ?? 'Complém.'; }
export function photoViewLabel(slot: number) {
  const side = photoViewFoot(slot) === 'gauche' ? 'Pied gauche' : 'Pied droit';
  return `${side} · ${fullLabels[slot % 8] ?? 'Vue complémentaire'}`;
}

export function PhotoViewGuide({ slot }: { slot: number }) {
  const view = slot % 8;
  const isRight = slot >= 8;
  const outline = 'M33 112 Q21 112 23 96 L29 65 Q23 49 23 35 Q22 28 27 27 Q25 18 31 18 Q29 10 35 11 Q34 3 41 5 Q45 2 48 10 Q53 2 59 9 Q64 5 66 14 L68 31 Q70 48 61 62 L59 85 Q64 105 51 111 Z';
  const mirror = isRight ? 'translate(88 0) scale(-1 1)' : '';
  return <>
    <span className="photo-guide-title">{photoViewShortLabel(slot)}</span>
    <svg className="photo-view-guide" viewBox="0 0 88 122" aria-label={photoViewLabel(slot)} role="img">
      <g transform={mirror}>
        {view === 1
          ? <><path d="M27 7 L25 71 Q14 107 34 115 Q54 122 61 104 L58 7"/><path className="photo-guide-detail" d="M25 95 Q40 84 58 95"/></>
          : view === 4 || view === 5
            ? <><path d="M52 10 L48 64 Q39 76 22 81 L10 85 Q5 90 10 98 Q38 106 74 99 Q84 95 82 85 L75 62 L75 10"/><path className="photo-guide-detail" d="M16 88 Q34 91 48 82"/></>
            : <><path d={outline}/>{view === 3 ? <path className="photo-guide-detail" d="M44 46 Q58 62 43 84"/> : <path className="photo-guide-detail" d="M40 31 L37 65 M47 31 L47 66"/>}{view === 0 && <ellipse className="photo-guide-focus" cx="46" cy="30" rx="25" ry="23"/>}</>}
      </g>
    </svg>
    {view >= 6 && <span className="photo-guide-note">Titre libre</span>}
  </>;
}