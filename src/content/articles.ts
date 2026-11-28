import { SOURCES, type Source } from './sources';

export interface Article {
  slug: string;
  category: 'cycle' | 'ttc' | 'prepare' | 'signs' | 'health';
  title: string;
  summary: string;
  readMinutes: number;
  /** Simple markup: "## " headings, "- " bullets, blank line between paragraphs. */
  body: string;
  sources: Source[];
  tags?: string[];
}

export const CATEGORIES: Record<Article['category'], string> = {
  cycle: 'Le cycle menstruel',
  ttc: 'Les essais bébé',
  prepare: 'Préparer la grossesse',
  signs: 'Premiers signes de grossesse',
  health: 'Ma santé',
};

export const ARTICLES: Article[] = [
  {
    slug: 'phases-du-cycle',
    category: 'cycle',
    title: 'Les phases du cycle',
    summary: 'Règles, phase folliculaire, ovulation, phase lutéale : ce qui se passe et quand.',
    readMinutes: 4,
    body: `Le cycle commence le premier jour des règles et se termine la veille des règles suivantes. Sa durée varie d’une personne à l’autre, et d’un cycle à l’autre.

## Les règles
L’endomètre (la muqueuse de l’utérus) s’élimine lorsque aucune grossesse ne s’est installée. Elles durent en général de 2 à 7 jours.

## La phase folliculaire
Sous l’effet de l’hormone FSH, plusieurs follicules se développent dans l’ovaire ; l’un d’eux devient dominant. Les œstrogènes augmentent et l’endomètre s’épaissit. C’est la phase dont la durée varie le plus : c’est elle qui explique la plupart des différences de longueur entre les cycles.

## L’ovulation
Un pic de LH déclenche la libération de l’ovocyte, en général 24 à 36 heures après le début du pic. L’ovocyte peut être fécondé pendant environ 12 à 24 heures.

## La phase lutéale
Le follicule devenu corps jaune produit de la progestérone, qui prépare l’endomètre à une éventuelle nidation et fait monter légèrement la température basale. Cette phase est plus stable, souvent autour de 12 à 14 jours. Sans grossesse, la progestérone chute et les règles arrivent.

## Qu’est-ce qu’un cycle « normal » ?
Chez l’adulte, un cycle dure le plus souvent entre 24 et 38 jours, et un écart de quelques jours d’un mois à l’autre est habituel. Des cycles très irréguliers ou très longs méritent d’en parler avec un professionnel.`,
    sources: [SOURCES.figo, SOURCES.cngof],
  },
  {
    slug: 'fenetre-fertile',
    category: 'ttc',
    title: 'Identifier sa fenêtre fertile',
    summary: 'Les 6 jours qui comptent, et pourquoi les rapports avant l’ovulation sont les plus importants.',
    readMinutes: 4,
    body: `La fenêtre fertile correspond aux jours où un rapport peut conduire à une grossesse. Elle dure environ 6 jours : les 5 jours qui précèdent l’ovulation et le jour de l’ovulation.

## Pourquoi avant l’ovulation ?
Les spermatozoïdes peuvent survivre jusqu’à 5 jours dans une glaire cervicale favorable, alors que l’ovocyte ne vit qu’environ une journée. Dans l’étude de référence de Wilcox (1995), aucune grossesse n’a été observée après des rapports ayant eu lieu uniquement après le jour de l’ovulation.

## Comment l’application l’estime
- Sans historique : à partir d’un cycle de 28 jours, ou de la durée que tu as indiquée. L’estimation est alors approximative.
- Avec ton historique : à partir de tes cycles les plus courts et les plus longs, ce qui élargit la fenêtre si tes cycles varient.
- Avec tes observations (glaire, tests LH, température) : l’estimation du cycle en cours est recalée sur ce que tu observes.

## Fréquence des rapports
Des rapports tous les 2 à 3 jours tout au long du cycle couvrent naturellement la fenêtre fertile, sans avoir besoin de tout programmer. C’est souvent moins stressant.

Une prédiction reste une estimation statistique : aucun calendrier ne peut garantir le jour exact de l’ovulation.`,
    sources: [SOURCES.wilcox, SOURCES.sensiplan],
  },
  {
    slug: 'signes-ovulation',
    category: 'ttc',
    title: 'Glaire, tests LH, température : lire les signes',
    summary: 'Ce que chaque observation indique, et ce qu’elle ne dit pas.',
    readMinutes: 5,
    body: `## La glaire cervicale
À l’approche de l’ovulation, la glaire devient plus abondante, transparente, glissante et étirable, comme du blanc d’œuf. Le dernier jour de cette glaire (le « jour sommet ») est souvent très proche de l’ovulation.

## Les tests urinaires LH
Ils détectent le pic de LH qui précède l’ovulation de 24 à 36 heures environ. Un test positif indique que l’ovulation est probablement imminente, mais ne prouve pas qu’elle a eu lieu. L’application parle alors d’ovulation « potentiellement détectée ».

## La température basale
Après l’ovulation, la progestérone fait monter la température de quelques dixièmes de degré. L’application applique la règle « 3 au-dessus de 6 » : trois températures consécutives plus hautes que les six précédentes, la troisième dépassant d’au moins 0,2 °C. Ce décalage confirme a posteriori qu’une ovulation a très probablement eu lieu : il ne permet pas de l’anticiper.

Pour des relevés fiables : au réveil, avant de te lever, à heure à peu près fixe, avec le même thermomètre. Une nuit courte, de la fièvre ou de l’alcool peuvent fausser une mesure.

## Croiser les observations
Quand un test LH positif est suivi d’un décalage thermique, l’application indique une ovulation « confirmée par tes observations ». Seuls des examens médicaux (échographie, dosage de progestérone) permettent une confirmation biologique.`,
    sources: [SOURCES.sensiplan, SOURCES.wilcox],
  },
  {
    slug: 'acide-folique',
    category: 'prepare',
    title: 'Acide folique : quand et pourquoi',
    summary: 'La supplémentation recommandée avant la conception et pendant le premier trimestre.',
    readMinutes: 3,
    body: `L’acide folique (vitamine B9) réduit le risque d’anomalies de fermeture du tube neural chez le bébé, comme le spina bifida.

## Ce qui est recommandé en France
Une supplémentation de 0,4 mg par jour est recommandée dès le projet de grossesse, idéalement au moins 4 semaines avant la conception, et jusqu’à 12 semaines de grossesse.

## Situations particulières
Une dose plus élevée peut être prescrite dans certains cas : antécédent de grossesse avec anomalie du tube neural, certains traitements (antiépileptiques, méthotrexate, sulfasalazine…), malabsorption digestive. En cas de maladie inflammatoire chronique de l’intestin, demande à ton médecin quelle dose te convient.

Ne modifie pas une prescription sans avis médical.`,
    sources: [SOURCES.spfFolate, SOURCES.cochraneFolate, SOURCES.vidalGrossesse],
  },
  {
    slug: 'consultation-preconceptionnelle',
    category: 'prepare',
    title: 'La consultation préconceptionnelle',
    summary: 'Faire le point avant la grossesse : vaccins, traitements, examens, habitudes.',
    readMinutes: 4,
    body: `Une consultation avant la grossesse, avec ton médecin, ta sage-femme ou ton gynécologue, permet de préparer la grossesse dans les meilleures conditions.

## Ce qui est abordé
- Les traitements en cours, pour vérifier qu’ils sont compatibles avec une grossesse.
- Les vaccinations (rubéole, rougeole, varicelle, coqueluche…) et les sérologies utiles, comme la toxoplasmose.
- La supplémentation en acide folique.
- Le frottis cervico-utérin s’il n’est pas à jour.
- Les habitudes de vie : tabac, alcool, alimentation, activité physique.
- Les maladies chroniques, pour planifier la grossesse en période stable.

## Questions à préparer
- Mes traitements sont-ils compatibles avec une grossesse et l’allaitement ?
- Quels vaccins dois-je mettre à jour avant de concevoir ?
- Quelle dose d’acide folique me convient ?
- Quand consulter si la grossesse tarde à venir ?`,
    sources: [SOURCES.hasSuivi, SOURCES.vidalGrossesse],
  },
  {
    slug: 'rch-et-projet-bebe',
    category: 'health',
    title: 'RCH et projet de grossesse',
    summary: 'Ce que disent les recommandations européennes, et les questions à poser à ton équipe.',
    readMinutes: 5,
    tags: ['ibd'],
    body: `Cette fiche donne des informations générales. Elle ne remplace pas l’avis de ton gastro-entérologue et ne doit jamais conduire à modifier ou arrêter un traitement de toi-même.

## La rémission, un point clé
Les recommandations européennes (ECCO) insistent sur l’intérêt de concevoir en période de rémission : une maladie active au moment de la conception ou pendant la grossesse est associée à davantage de complications. Une RCH en rémission n’a en général pas d’effet notable sur la fertilité.

## Les traitements pendant la grossesse
L’ECCO considère que la plupart des traitements d’entretien peuvent être poursuivis pendant la grossesse, car l’arrêt expose à un risque de poussée. Pour les biothérapies, dont l’ustekinumab (Stelara), les données sont plus limitées que pour les anti-TNF mais n’ont pas montré de signal inquiétant. La décision de poursuivre, et le calendrier des injections, se prennent avec ton gastro-entérologue.

## Après la naissance
L’ustekinumab traverse le placenta. Une mise en garde officielle concerne les vaccins vivants (comme le BCG ou le rotavirus) chez les nourrissons exposés pendant la grossesse : il faut en informer le pédiatre, qui adaptera le calendrier. L’allaitement est à discuter avec ton équipe : le passage dans le lait est faible.

## Préparer la consultation
- Ma maladie est-elle assez stable pour commencer les essais ?
- Faut-il adapter le calendrier de mes injections pendant la grossesse ?
- Quelle dose d’acide folique me convient ? Faut-il vérifier fer, vitamine B12 ou vitamine D ?
- Quels symptômes digestifs doivent me faire consulter rapidement ?
- Comment se coordonneront mon gastro-entérologue et l’équipe obstétricale ?
- Quelles précautions pour la vaccination de mon bébé ?

Pour toute question sur un médicament pendant la grossesse ou l’allaitement, ton médecin peut aussi s’appuyer sur le CRAT.`,
    sources: [SOURCES.ecco, SOURCES.afa, SOURCES.vidalUste, SOURCES.crat],
  },
  {
    slug: 'premiers-signes',
    category: 'signs',
    title: 'Premiers signes de grossesse ou syndrome prémenstruel ?',
    summary: 'Pourquoi les symptômes se ressemblent, et quand faire un test.',
    readMinutes: 3,
    body: `Seins sensibles, fatigue, ballonnements, légères crampes : ces signes sont fréquents à la fois avant les règles et en tout début de grossesse, car ils sont liés à la progestérone dans les deux cas. Ils ne permettent donc pas de savoir si une grossesse a commencé.

## Le signe le plus fiable : le retard de règles
Un retard de règles chez une personne dont les cycles sont habituellement réguliers est le premier signe à prendre en compte.

## Les tests
- Le test urinaire détecte l’hormone hCG. Il est fiable à partir du jour des règles attendues ; fait trop tôt, il peut être faussement négatif. Le test du matin est plus concentré.
- La prise de sang (dosage de bêta-hCG) confirme la grossesse et peut être répétée pour suivre son évolution.

## Quand consulter
Après un test positif, prends rendez-vous avec ton médecin, ta sage-femme ou ton gynécologue. Consulte en urgence en cas de douleur abdominale intense, de saignements abondants, de malaise ou de douleur à l’épaule.`,
    sources: [SOURCES.cngof, SOURCES.vidalGrossesse],
  },
  {
    slug: 'idees-recues',
    category: 'ttc',
    title: 'Idées reçues sur la fertilité',
    summary: 'Positions, jambes en l’air, « tous les jours »… ce qui est démontré et ce qui ne l’est pas.',
    readMinutes: 3,
    body: `## « Il faut avoir des rapports tous les jours »
Des rapports tous les 1 à 2 jours ou tous les 2 à 3 jours pendant la fenêtre fertile donnent des chances comparables. Le rythme qui convient au couple est le bon.

## « L’ovulation a toujours lieu le 14e jour »
C’est vrai seulement pour certains cycles de 28 jours. L’ovulation varie d’un cycle à l’autre, surtout quand la phase folliculaire varie.

## « Une position ou rester allongée aide »
Aucune étude n’a montré qu’une position ou le fait de rester allongée après un rapport augmente les chances de grossesse.

## « Si ça ne marche pas en 3 mois, il y a un problème »
Chez un couple sans difficulté particulière, environ 8 sur 10 conçoivent dans l’année. Il est habituellement conseillé de consulter après 12 mois d’essais, ou après 6 mois à partir de 35 ans, et plus tôt en cas de cycles très irréguliers ou d’antécédents connus.`,
    sources: [SOURCES.wilcox, SOURCES.cngof],
  },
];

export const DID_YOU_KNOW: { text: string; source: Source }[] = [
  { text: 'Les spermatozoïdes peuvent survivre jusqu’à 5 jours dans une glaire cervicale favorable : les rapports avant l’ovulation comptent le plus.', source: SOURCES.wilcox },
  { text: 'La phase lutéale est la partie la plus stable du cycle : ce sont surtout les variations avant l’ovulation qui changent la durée des cycles.', source: SOURCES.figo },
  { text: 'La hausse de température après l’ovulation ne fait que quelques dixièmes de degré : elle confirme l’ovulation après coup, elle ne l’annonce pas.', source: SOURCES.sensiplan },
  { text: 'En France, le terme est calculé à 41 semaines d’aménorrhée, soit environ 9 mois après le début de grossesse.', source: SOURCES.hasSuivi },
  { text: 'L’acide folique est recommandé au moins 4 semaines avant la conception, car le tube neural se ferme très tôt, souvent avant même que l’on sache être enceinte.', source: SOURCES.spfFolate },
];
