import { useState, type PointerEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import { FOOT_OUTLINE, TOE_CENTERS, visitMarkers, type FootMarker } from '@/lib/anamnesis/photo-analysis';
import type { Visit } from '@/lib/anamnesis/model';

export function FootSchema({v,setV}: {v:Visit;setV:<K extends keyof Visit>(key:K,value:Visit[K])=>void}) {
  const markers = visitMarkers(v);
  const [selected,setSelected] = useState<string | null>(null);
  const [adding,setAdding] = useState(false);
  const [dragging,setDragging] = useState<string | null>(null);
  const save = (m:FootMarker) => setV('schemaPodologique',{hidden:v.schemaPodologique?.hidden ?? [],markers:[...(v.schemaPodologique?.markers ?? []).filter(x=>x.id!==m.id),m]});
  const point = (e:PointerEvent<SVGSVGElement>) => {const r=e.currentTarget.getBoundingClientRect();return {x:Math.max(12,Math.min(108,(e.clientX-r.left)/r.width*120)),y:Math.max(5,Math.min(230,(e.clientY-r.top)/r.height*240))};};
  return <section className="grid gap-4" aria-label="Schéma podologique annoté">
    <div className="flex flex-wrap items-center gap-3"><h3 className="mr-auto text-lg font-semibold">Schéma podologique annoté</h3><Button type="button" variant={adding?'medical':'medicalOutline'} aria-pressed={adding} onClick={()=>setAdding(!adding)}><Plus />{adding?'Annuler l’ajout':'Ajouter un repère'}</Button></div>
    <div className="foot-schema-grid">{(['plantaire','dorsale'] as const).flatMap(view=>(['gauche','droit'] as const).map(side=><figure key={`${view}-${side}`}><figcaption className="text-center text-sm font-semibold">{view==='plantaire'?'Vue plantaire':'Vue dorsale'}<br/>Pied {side}</figcaption>
      <svg viewBox="0 0 120 240" role="img" aria-label={`Pied ${side} — vue ${view}`} className="foot-schema" onPointerDown={e=>{if(!adding)return;const p=point(e);const m:FootMarker={id:crypto.randomUUID(),source:'',side,view,...p,label:'Observation à préciser'};save(m);setSelected(m.id);setAdding(false);}} onPointerMove={e=>{if(!dragging)return;const m=markers.find(m=>m.id===dragging);if(m)save({...m,...point(e)});}} onPointerUp={()=>setDragging(null)} onPointerCancel={()=>setDragging(null)}>
        <g transform={side==='gauche'?'translate(120 0) scale(-1 1)':undefined}>
          <path d={FOOT_OUTLINE} className="foot-outline"/>
          {view==='dorsale'?<g className="foot-detail">{TOE_CENTERS.map(([x,y],i)=><g key={i}><ellipse cx={x} cy={y+3} rx={i===0?7:4} ry={i===0?9:6}/><path d={`M${x} ${y+12} Q${x+2} 65 ${50+i*7} 145`}/></g>)}<path d="M35 146 Q59 158 77 146 M36 178 Q53 165 73 178"/></g>:<g className="foot-detail"><path d="M28 87 Q65 111 91 79 M80 109 Q56 142 72 170 M30 181 Q52 170 78 182 M29 199 Q52 213 77 199"/><path d="M52 103 Q39 139 42 166" strokeDasharray="3 3"/></g>}
        </g>
        {markers.map((m,i)=>m.side===side&&m.view===view?<g key={m.id} transform={`translate(${m.x} ${m.y})`} className={`foot-marker ${selected===m.id?'is-selected':''}`} role="button" tabIndex={0} aria-label={`Repère ${i+1} : ${m.label}`} onKeyDown={e=>{const delta:Record<string,[number,number]>={ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-2],ArrowDown:[0,2]};const d=delta[e.key];if(d){e.preventDefault();save({...m,x:Math.max(12,Math.min(108,m.x+d[0])),y:Math.max(5,Math.min(230,m.y+d[1]))});}else if(e.key==='Enter')setSelected(m.id);}} onPointerDown={e=>{e.stopPropagation();e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId);setSelected(m.id);setDragging(m.id);}}><circle r="13"/><text textAnchor="middle" dominantBaseline="central">{i+1}</text></g>:null)}
      </svg></figure>))}</div>
    <ol className="grid gap-3">{markers.map((m,i)=><li key={m.id} className="foot-legend"><strong>{i+1}</strong><div className="min-w-0 flex-1"><p className="text-sm font-semibold">Pied {m.side} · {m.view}</p><input aria-label={`Légende du repère ${i+1}`} className="input" value={m.label} onFocus={()=>setSelected(m.id)} onChange={e=>save({...m,label:e.target.value})}/></div><Button variant="medicalOutline" type="button" size="icon" aria-label={`Supprimer le repère ${i+1}`} title="Supprimer ce repère" onClick={()=>setV('schemaPodologique',{markers:(v.schemaPodologique?.markers??[]).filter(x=>x.id!==m.id),hidden:[...(v.schemaPodologique?.hidden??[]),...(m.source?[m.source]:[])]})}><Trash2/></Button></li>)}</ol>
  </section>;
}