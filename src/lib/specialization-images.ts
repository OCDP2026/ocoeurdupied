import child from "@/assets/soin-enfant.webp";
import nail from "@/assets/soin-ongle.webp";
import diabetes from "@/assets/soin-diabetique.webp";
import orthonyxia from "@/assets/soin-orthonyxie.webp";
import sport from "@/assets/soin-sportif.webp";
import orthoplasty from "@/assets/specialisation-orthoplastie.webp";
import geriatric from "@/assets/specialisation-geriatrique.webp";
import oncology from "@/assets/specialisation-oncologique.webp";
import fungal from "@/assets/specialisation-mycoses.webp";
import fissures from "@/assets/specialisation-crevasses.webp";

/** Reuse approved artwork; keep illustration selection independent of medical advice. */
export const specializationImages: Record<string, string> = {
  "Enfant et adulte": child,
  "Ongles incarnés": nail,
  "Pied diabétique": diabetes,
  Orthonyxie: orthonyxia,
  Orthoplastie: orthoplasty,
  "Pied du sportif": sport,
  "Pied gériatrique": geriatric,
  "Patient oncologique": oncology,
  Mycoses: fungal,
  Crevasses: fissures,
};