import { addDays, type ISODate } from './dates';
import type { PregnancyDating } from './pregnancy';

export interface PrenatalEvent {
  id: string;
  title: string;
  detail: string;
  fromSA: number;
  toSA: number;
  from: ISODate;
  to: ISODate;
  kind: 'consultation' | 'echo' | 'exam' | 'admin' | 'vaccine' | 'prep';
  status: 'done' | 'current' | 'upcoming';
  conditional?: boolean;
}

type Def = Omit<PrenatalEvent, 'from' | 'to' | 'status'>;

/** French prenatal follow-up (HAS / Assurance maladie), in weeks of amenorrhea. */
export const PRENATAL_DEFS: Def[] = [
  { id: 'c1', title: '1re consultation et déclaration de grossesse', detail: 'Avant la fin de la 14e SA. Prescription des premiers examens (groupe sanguin, sérologies, glycémie si facteurs de risque).', fromSA: 6, toSA: 14, kind: 'consultation' },
  { id: 'epp', title: 'Entretien prénatal précoce', detail: 'Obligatoire, avec une sage-femme ou un médecin, pour parler de tes besoins et de ton projet de naissance.', fromSA: 10, toSA: 20, kind: 'prep' },
  { id: 'e1', title: 'Échographie du 1er trimestre', detail: 'Entre 11 SA et 13 SA + 6 j : datation de la grossesse et dépistage combiné de la trisomie 21 (proposé).', fromSA: 11, toSA: 14, kind: 'echo' },
  { id: 'c4', title: 'Consultation du 4e mois', detail: 'Consultations mensuelles à partir du 4e mois.', fromSA: 16, toSA: 20, kind: 'consultation' },
  { id: 'coq', title: 'Vaccination contre la coqueluche', detail: 'Recommandée à chaque grossesse, à partir de 20 SA, pour protéger le nouveau-né.', fromSA: 20, toSA: 36, kind: 'vaccine' },
  { id: 'e2', title: 'Échographie du 2e trimestre', detail: 'Échographie morphologique, autour de 22 SA.', fromSA: 20, toSA: 25, kind: 'echo' },
  { id: 'c5', title: 'Consultation du 5e mois', detail: '', fromSA: 20, toSA: 24, kind: 'consultation' },
  { id: 'c6', title: 'Consultation du 6e mois', detail: 'Dépistage de l’hépatite B et numération sanguine.', fromSA: 24, toSA: 28, kind: 'consultation' },
  { id: 'hgpo', title: 'Dépistage du diabète gestationnel (HGPO)', detail: 'Uniquement en cas de facteurs de risque, entre 24 et 28 SA.', fromSA: 24, toSA: 28, kind: 'exam', conditional: true },
  { id: 'prep', title: 'Séances de préparation à la naissance', detail: '7 séances prises en charge, à organiser avec ta sage-femme.', fromSA: 24, toSA: 37, kind: 'prep' },
  { id: 'c7', title: 'Consultation du 7e mois', detail: '', fromSA: 28, toSA: 32, kind: 'consultation' },
  { id: 'e3', title: 'Échographie du 3e trimestre', detail: 'Autour de 32 SA : croissance et position du bébé, placenta.', fromSA: 30, toSA: 35, kind: 'echo' },
  { id: 'vrs', title: 'Protection contre la bronchiolite (VRS)', detail: 'Selon la saison : vaccination maternelle possible entre 32 et 36 SA, ou traitement préventif du bébé après la naissance. À discuter.', fromSA: 32, toSA: 36, kind: 'vaccine', conditional: true },
  { id: 'c8', title: 'Consultation du 8e mois', detail: '', fromSA: 32, toSA: 37, kind: 'consultation' },
  { id: 'anes', title: 'Consultation d’anesthésie', detail: 'Obligatoire au 8e mois, même sans projet de péridurale.', fromSA: 32, toSA: 37, kind: 'consultation' },
  { id: 'sgb', title: 'Prélèvement vaginal (streptocoque B)', detail: 'Dépistage en fin de grossesse.', fromSA: 34, toSA: 38, kind: 'exam' },
  { id: 'c9', title: 'Consultation du 9e mois', detail: '', fromSA: 37, toSA: 41, kind: 'consultation' },
  { id: 'terme', title: 'Terme', detail: 'Au-delà, une surveillance rapprochée est mise en place à la maternité.', fromSA: 41, toSA: 41, kind: 'consultation' },
];

export function prenatalSchedule(dating: PregnancyDating, todayDate: ISODate): PrenatalEvent[] {
  return PRENATAL_DEFS.map((d) => {
    const from = addDays(dating.lmp, d.fromSA * 7);
    const to = addDays(dating.lmp, d.toSA * 7 + (d.toSA === d.fromSA ? 0 : -1));
    const status: PrenatalEvent['status'] = todayDate > to ? 'done' : todayDate >= from ? 'current' : 'upcoming';
    return { ...d, from, to, status };
  });
}

export function maternityLeaveStart(dating: PregnancyDating, previousChildren = 0): ISODate {
  // Prenatal leave: 6 weeks for the 1st and 2nd child, 8 weeks from the 3rd.
  return addDays(dating.dueDateFR, previousChildren >= 2 ? -56 : -42);
}
