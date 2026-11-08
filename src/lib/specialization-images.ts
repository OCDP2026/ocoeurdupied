import child from "@/assets/soin-enfant.jpg";
import nail from "@/assets/soin-ongle.jpg";
import diabetes from "@/assets/soin-diabetique.jpg";
import orthonyxia from "@/assets/soin-orthonyxie.jpg";
import sport from "@/assets/soin-sportif.jpg";
import orthoplasty from "@/assets/specialisation-orthoplastie.jpg";
import geriatric from "@/assets/specialisation-geriatrique.jpg";
import oncology from "@/assets/specialisation-oncologique.jpg";
import fungal from "@/assets/specialisation-mycoses.jpg";
import fissures from "@/assets/specialisation-crevasses.jpg";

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