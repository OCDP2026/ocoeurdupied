export type DoctorAddress = { street?: {fr?: string; nl?: string}; number?: string; postalCode?: string; city?: {fr?: string; nl?: string}; contact?: {type: string; value: string}[] | null };
export type DirectoryDoctor = { professionalId: string; professionType: string; lastName: string; firstName: string; addresses?: DoctorAddress[] };
export function doctorSuggestions(rows: DirectoryDoctor[]) {
  return rows.filter(d => d.professionType === 'PHYSICIAN').flatMap(d => {
    const addresses = d.addresses?.length ? d.addresses : [{}];
    return addresses.map((a, i) => ({
      id: `${d.professionalId}-${i}`, name: `${d.lastName} ${d.firstName}`.trim(),
      address: [a.street?.fr || a.street?.nl, a.number, a.postalCode, a.city?.fr || a.city?.nl].filter(Boolean).join(' '),
      phone: a.contact?.find(c => ['TEL','PHONE','TELEPHONE','MOBILE','GSM'].includes(c.type.toUpperCase()))?.value ?? '',
    }));
  });
}