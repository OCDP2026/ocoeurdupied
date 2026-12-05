import { sectorBySlug, sectorForCode } from './home-sectors';
import { citiesForPostalCode } from './postal-codes';
type Opt=string|null|undefined;
type TitleInput={lastName:string;firstName:string;birthDate?:Opt;address?:Opt;postalCode?:Opt;sector?:Opt;location?:Opt;notes?:Opt;accessNotes?:Opt};
const normalizeText=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const CITY_POSTAL_ALIASES:[string,string][]=[
 ['berchem sainte agathe','1082'],['neder over heembeek','1120'],['woluwe saint lambert','1200'],
 ['woluwe saint pierre','1150'],['saint josse ten noode','1210'],['molenbeek saint jean','1080'],
 ['watermael boitsfort','1170'],['rhode saint genese','1640'],['sint genesius rode','1640'],
 ['sint pieters leeuw','1600'],['leeuw saint pierre','1600'],['wezembeek oppem','1970'],
 ['strombeek bever','1853'],['saint gilles','1060'],['steenokkerzeel','1820'],
 ['schaerbeek','1030'],['schaarbeek','1030'],['anderlecht','1070'],['auderghem','1160'],
 ['koekelberg','1081'],['grimbergen','1850'],['ganshoren','1083'],['etterbeek','1040'],
 ['molenbeek','1080'],['bruxelles','1000'],['vilvoorde','1800'],['wolvertem','1861'],
 ['zaventem','1930'],['vilvorde','1800'],['merchtem','1785'],['linkebeek','1630'],
 ['drogenbos','1620'],['kraainem','1950'],['tervuren','3080'],['overijse','3090'],
 ['machelen','1830'],['dilbeek','1700'],['ixelles','1050'],['brussel','1000'],
 ['humbeek','1851'],['beersel','1650'],['forest','1190'],['laeken','1020'],
 ['wemmel','1780'],['beigem','1852'],['zellik','1731'],['diegem','1831'],
 ['haeren','1130'],['uccle','1180'],['jette','1090'],['evere','1140'],
 ['meise','1860'],['laken','1020'],['haren','1130'],['halle','1500'],['asse','1730'],
];
const validBelgianPostal=(code:string)=>/^[1-9]\d{3}$/.test(code)&&(citiesForPostalCode(code).length>0||Boolean(sectorForCode(code)));
export function isCabinetAddress(address?:Opt){
 const norm=normalizeText(address??'');
 return Boolean(norm&&(/\bo coeur du pied\b/.test(norm)||/\beeuwfeestlaan 6\b/.test(norm)));
}
export function extractBelgianPostalCode(text?:Opt,opts?:{allowCityMatch?:boolean}){
 if(!text)return '';
 const cleaned=text
  .replace(/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/g,' ')
  .replace(/\b\d{1,2}\s*[./-]\s*\d{1,2}\s*[./-]\s*\d{2,4}\b/g,' ')
  .replace(/(?:\+|00)\s*\d[\d\s./-]{6,}/g,' ')
  .replace(/\b0\d[\d\s./-]{7,}\b/g,' ');
 for(const m of cleaned.matchAll(/\b([1-9]\d{3})\b/g)){
  const code=m[1]??'';
  if(validBelgianPostal(code))return code;
 }
 if(opts?.allowCityMatch){
  const padded=` ${normalizeText(text)} `;
  for(const [city,code] of CITY_POSTAL_ALIASES){
   if(padded.includes(` ${city} `))return code;
  }
 }
 return '';
}
export function shortBirthDate(d?:Opt){const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(d??'');return m?`${m[3]}.${m[2]}.${(m[1]??'').slice(2)}`:'';}
export function patientLabel(p:TitleInput){return [`${p.lastName.trim().toUpperCase()} ${p.firstName.trim()}`.trim(),shortBirthDate(p.birthDate)].filter(Boolean).join(' - ');}
export function googleEventTitle(p:TitleInput){return patientLabel(p);}
const zoneCode=(name?:string)=>/^Z\d+/i.exec(name??'')?.[0]?.toUpperCase()??'';
export function agendaTitle(p:TitleInput){
 if(p.location==='cabinet'||isCabinetAddress(p.address))return ['Cabinet','1860',patientLabel(p)].join(' - ');
 const explicitCp=p.postalCode?.trim()??'';
 const postal=(validBelgianPostal(explicitCp)?explicitCp:'')
  ||extractBelgianPostalCode(p.address)
  ||extractBelgianPostalCode(p.notes)
  ||extractBelgianPostalCode(p.accessNotes)
  ||extractBelgianPostalCode(p.address,{allowCityMatch:true});
 const zone=zoneCode(sectorBySlug(p.sector??'')?.name)
  ||zoneCode(p.sector??'')
  ||zoneCode(sectorForCode(postal)?.name)
  ||(/\b(Z[1-8])\b/i.exec(`${p.notes??''} ${p.accessNotes??''}`)?.[1]?.toUpperCase()??'');
 return [zone,postal,patientLabel(p)].filter(Boolean).join(' - ');
}
