export interface Source {
  label: string;
  url: string;
}

export const SOURCES = {
  wilcox: { label: 'Wilcox AJ et al. Timing of sexual intercourse in relation to ovulation. N Engl J Med 1995', url: 'https://doi.org/10.1056/NEJM199512073332301' },
  figo: { label: 'Munro MG et al. FIGO ovulatory disorders & normal limits of menstruation, Int J Gynaecol Obstet 2018', url: 'https://doi.org/10.1002/ijgo.12666' },
  sensiplan: { label: 'Frank-Herrmann P et al. Effectiveness of a fertility awareness based method (méthode symptothermique). Hum Reprod 2007', url: 'https://doi.org/10.1093/humrep/dem003' },
  ecco: { label: 'ECCO — European Crohn’s and Colitis Guidelines on Sexuality, Fertility, Pregnancy and Lactation (2022, publiées 2023)', url: 'https://research-information.bris.ac.uk/en/publications/european-crohns-and-colitis-guidelines-on-sexuality-fertility-pre/' },
  afa: { label: 'AFA Crohn RCH France — Grossesse et MICI (brochure patients)', url: 'https://www.afa.asso.fr/wp-content/uploads/2021/08/14-Grossesse-et-MICI-vf.pdf' },
  vidalUste: { label: 'VIDAL — Stelara (ustekinumab) : mise en garde relative aux vaccins vivants chez les nourrissons exposés in utero', url: 'https://www.vidal.fr/actualites/29928-stelara-ustekinumab-mise-en-garde-relative-aux-vaccins-vivants-chez-les-nourrissons-exposes-in-utero.html' },
  crat: { label: 'CRAT — Centre de référence sur les agents tératogènes (médicaments, grossesse et allaitement)', url: 'https://www.lecrat.fr' },
  vidalGrossesse: { label: 'VIDAL Recommandations — Grossesse (suivi de)', url: 'https://www.vidal.fr/recommandations/4020/grossesse_suivi_de/a_savoir/' },
  cochraneFolate: { label: 'Cochrane — Suppléments d’acide folique avant la conception et en début de grossesse', url: 'https://www.cochrane.org/fr/CD007950/les-supplements-dacide-folique-avant-la-conception-et-au-debut-de-la-grossesse-jusqua-12-semaines' },
  spfFolate: { label: 'Santé publique France — Acide folique et prévention des anomalies de fermeture du tube neural', url: 'https://santepubliquefrance.fr/content/download/682851/4514695?version=1' },
  hasSuivi: { label: 'HAS — Suivi et orientation des femmes enceintes en fonction des situations à risque identifiées', url: 'https://www.has-sante.fr/jcms/c_547976/fr/suivi-et-orientation-des-femmes-enceintes-en-fonction-des-situations-a-risque-identifiees' },
  cngof: { label: 'CNGOF — Collège national des gynécologues et obstétriciens français (informations patientes)', url: 'https://www.cngof.fr' },
} satisfies Record<string, Source>;
