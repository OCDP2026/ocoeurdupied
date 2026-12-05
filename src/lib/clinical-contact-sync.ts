export type ClinicalContactPatch = {
  email?: string;
  phone?: string;
  address?: string;
};

type ClinicalContactSource = {
  email?: string | null;
  tel?: string | null;
  adresse?: string | null;
};

function nonEmpty(value: string | null | undefined): string | undefined {
  const cleaned = value?.trim();
  return cleaned ? cleaned : undefined;
}

/** Keeps logistical booking contacts aligned without replacing a cabinet address by a home address. */
export function clinicalContactPatch(dossier: ClinicalContactSource, location: string): ClinicalContactPatch {
  const patch: ClinicalContactPatch = {};
  const email = nonEmpty(dossier.email);
  const phone = nonEmpty(dossier.tel);
  const address = nonEmpty(dossier.adresse);
  if (email) patch.email = email;
  if (phone) patch.phone = phone;
  if (location === 'domicile' && address) patch.address = address;
  return patch;
}
