import { z } from 'zod';
import { emptyFinding, GROUPS, LOCATIONS } from './podology';
import type { Visit } from './model';

export const photoAnalysisSchema = z.object({
  observations: z.array(z.object({ side: z.enum(['gauche', 'droit', 'indetermine']), group: z.enum(['lesions','ongles','orteils','avantPied','medioPied','arrierePied','cheville']), item: z.string(), localisation: z.array(z.string()), details: z.string(), view: z.enum(['plantaire','dorsale']) }).strict()),
  report: z.string(), warnings: z.array(z.string()),
  photoIssues: z.array(z.object({stage:z.enum(['AVANT','APRÈS']),index:z.number().int().min(1).max(16),defect:z.string(),guidance:z.string()}).strict()).optional(),
}).strict();
export type PhotoAnalysis = z.infer<typeof photoAnalysisSchema>;
export type FootMarker = { id: string; source: string; side: 'gauche' | 'droit'; view: 'plantaire' | 'dorsale'; x: number; y: number; label: string };
export type AiField = { key: string; text: string; validatedAt: string | null };
export const FOOT_OUTLINE = 'M38 222 C21 221 16 205 20 183 C24 165 34 143 29 121 C25 106 16 91 19 72 C20 65 24 61 28 63 L26 51 C24 42 28 37 34 38 L35 29 C34 20 40 16 46 19 L49 17 C47 7 56 3 61 9 L65 18 C68 5 79 7 81 18 L83 33 C89 33 98 37 100 49 C105 63 103 80 94 94 C86 108 82 122 82 137 C82 155 89 178 85 196 C82 215 66 227 38 222 Z';
export const TOE_CENTERS = [[75,28],[56,22],[42,32],[33,44],[26,65]] as const;
export function zonePoint(zone: string, group: string): { x: number; y: number; view: FootMarker['view'] } {
  const toe = Number(zone.slice(0,2));
  const p = TOE_CENTERS[toe-1];
  if (p) return { x:p[0], y:p[1], view: group === 'ongles' || group === 'orteils' ? 'dorsale' : 'plantaire' };
  const y = zone.includes('Talon') ? 195 : zone.includes('Cheville') ? 220 : zone.includes('médio') ? 135 : zone.includes('Avant') ? 85 : group === 'arrierePied' ? 195 : group === 'medioPied' ? 135 : group === 'cheville' ? 220 : 85;
  return { x: zone.includes('médial') ? 80 : zone.includes('latéral') ? 26 : 58, y, view:zone.includes('dorsale') ? 'dorsale' : 'plantaire' };
}
export function automaticMarkers(v: Visit): FootMarker[] {
  const markers: FootMarker[] = [];
  for (const side of ['gauche','droit'] as const) for (const g of GROUPS) {
    const f = v.pieds[side].constats[g.id];
    if (!f) continue;
    for (const item of f.items.filter(i => i !== 'Sans particularité')) for (const zone of f.localisation) {
      const source = `${side}:${g.id}:${item}:${zone}`;
      const p = zonePoint(zone,g.id);
      markers.push({ id:source, source, side, ...p, x:side === 'gauche' ? 120-p.x : p.x, label:`${item} — ${zone}${f.details ? ` : ${f.details}` : ''}` });
    }
  }
  return markers;
}
export function visitMarkers(v: Visit): FootMarker[] {
  const manual = v.schemaPodologique?.markers ?? [];
  const hidden = v.schemaPodologique?.hidden ?? [];
  const auto = automaticMarkers(v).filter(m => !hidden.includes(m.source));
  return [...auto.map(m => manual.find(x => x.source === m.source) ?? m), ...manual.filter(m => !m.source)];
}
export function applyPhotoAnalysis(v: Visit, analysis: PhotoAnalysis): { pieds: Visit['pieds']; fields: AiField[] } {
  const pieds = structuredClone(v.pieds); const fields = [...(v.aiFields ?? [])];
  for (const o of analysis.observations) {
    const g = GROUPS.find(g => g.id === o.group);
    if (o.side === 'indetermine' || !g || !(g.options as readonly string[]).includes(o.item)) continue;
    const locations = o.localisation.filter(l => LOCATIONS.includes(l));
    if (!locations.length) continue;
    const original = v.pieds[o.side].constats[o.group] ?? emptyFinding();
    const current = pieds[o.side].constats[o.group] ?? emptyFinding();
    // Preserve manually entered findings; AI fills only an empty group.
    if (original.items.length || original.details || original.localisation.length) continue;
    pieds[o.side].constats[o.group] = { ...current, items:[...new Set([...current.items,o.item])], localisation:[...new Set([...current.localisation,...locations])], details:[current.details,o.details].filter(Boolean).join('\n') };
    const key=`${o.side}:${o.group}`;
    if(!fields.some(f=>f.key===key))fields.push({key,text:o.details,validatedAt:null});
  }
  return { pieds, fields };
}