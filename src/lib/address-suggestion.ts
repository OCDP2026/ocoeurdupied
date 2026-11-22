import { hasStreetNumber } from './team-patient-validation';

/** Street-level suggestions must not erase a house number already entered. */
export function retainHouseNumber(entered: string, suggested: string) {
  if (hasStreetNumber(suggested) || !hasStreetNumber(entered)) return suggested;
  const number = entered.match(/(?:^|\s)(\d+[a-z]?(?:\s*[-/]\s*\d+[a-z]?)?(?:\s+(?:boîte|boite|bus|bte)\s*[a-z0-9]+)?)\s*$/i)?.[1];
  return number ? `${suggested.trim()} ${number}` : suggested;
}