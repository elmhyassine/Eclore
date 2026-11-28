import type { CycleStatus } from '../domain/cycles';
import { diffDays, type ISODate } from '../domain/dates';
import type { Profile } from '../domain/types';
import { hasIBD } from '../domain/types';

export interface Tip {
  id: string;
  text: string;
  link?: { to: string; label: string };
}

/** Context-aware next steps. Short, non-anxious, and never about changing a treatment. */
export function nextSteps(profile: Profile, status: CycleStatus | undefined, todayDate: ISODate, periodsCount: number): Tip[] {
  const tips: Tip[] = [];
  if (!periodsCount) {
    tips.push({ id: 'lmp', text: 'Indique le premier jour de tes dernières règles pour obtenir tes premières estimations.', link: { to: '/calendrier?action=period', label: 'Ajouter' } });
  }
  const folate = profile.medical.supplements.some((s) => /fol|b9/i.test(s.name));
  if (!folate && (profile.mode === 'ttc' || profile.mode === 'preconception')) {
    tips.push({ id: 'folate', text: 'Une supplémentation en acide folique est recommandée dès le projet de grossesse. Parles-en à ton médecin ou ta sage-femme pour la dose adaptée.', link: { to: '/comprendre/acide-folique', label: 'En savoir plus' } });
  }
  if (hasIBD(profile) && (profile.mode === 'ttc' || profile.mode === 'preconception')) {
    tips.push({ id: 'ibd', text: 'Une consultation préconceptionnelle avec ton gastro-entérologue et ton gynécologue ou ta sage-femme permet de préparer la grossesse en période de rémission.', link: { to: '/comprendre/rch-et-projet-bebe', label: 'Questions à poser' } });
  }
  if (profile.contraceptionStopDate && diffDays(profile.contraceptionStopDate, todayDate) < 100 && diffDays(profile.contraceptionStopDate, todayDate) >= 0) {
    tips.push({ id: 'contra', text: 'Tu as arrêté ta contraception il y a peu : les premiers cycles peuvent être irréguliers, les prévisions s’affineront avec le temps.' });
  }
  if (status) {
    if (status.phase === 'follicular' && status.daysUntilNextPeriod > 0 && diffDays(todayDate, status.prediction.fertileStart) <= 3) {
      tips.push({ id: 'fw-soon', text: 'Ta fenêtre fertile estimée approche : c’est le bon moment pour observer ta glaire et, si tu le souhaites, commencer les tests LH.' });
    }
    if (status.phase === 'fertile' || status.phase === 'ovulation') {
      tips.push({ id: 'fw', text: 'Tu es dans ta fenêtre fertile estimée. Des rapports tous les 2 à 3 jours la couvrent bien, sans pression.', link: { to: '/comprendre/fenetre-fertile', label: 'Comprendre' } });
    }
    if (status.phase === 'late') {
      tips.push({ id: 'late', text: 'Tes règles sont attendues. Si tu le souhaites, un test urinaire est fiable à partir de maintenant.', link: { to: '/comprendre/premiers-signes', label: 'Bien lire un test' } });
    }
  }
  return tips.slice(0, 3);
}
