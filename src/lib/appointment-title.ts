import { sectorBySlug, sectorForCode } from './home-sectors';
type Opt=string|null|undefined;
type TitleInput={lastName:string;firstName:string;birthDate?:Opt;address?:Opt;sector?:Opt;location?:Opt};
export function shortBirthDate(d?:Opt){const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(d??'');return m?`${m[3]}.${m[2]}.${(m[1]??'').slice(2)}`:'';}
export function patientLabel(p:TitleInput){return [`${p.lastName.trim().toUpperCase()} ${p.firstName.trim()}`.trim(),shortBirthDate(p.birthDate)].filter(Boolean).join(' - ');}
export function googleEventTitle(p:TitleInput){return patientLabel(p);}
const zoneCode=(name?:string)=>/^Z\d+/i.exec(name??'')?.[0]?.toUpperCase()??'';
export function agendaTitle(p:TitleInput){
 if(p.location==='cabinet')return ['Cabinet','1860',patientLabel(p)].join(' - ');
 const postal=/\b\d{4}\b/.exec(p.address??'')?.[0]??'';
 const zone=zoneCode(sectorBySlug(p.sector??'')?.name)||zoneCode(p.sector??'')||zoneCode(sectorForCode(postal)?.name);
 return [zone,postal,patientLabel(p)].filter(Boolean).join(' - ');
}
