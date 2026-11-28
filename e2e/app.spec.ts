import { expect, test, type Page } from '@playwright/test';

const PW = 'une phrase secrète solide';

function iso(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function createAccount(page: Page) {
  await page.goto('/');
  await page.getByLabel(/Choisis un mot de passe/).fill(PW);
  await page.getByLabel('Confirme le mot de passe').fill(PW);
  await page.getByText(/J’ai compris/).click();
  await page.getByRole('button', { name: /Créer mon espace sécurisé/ }).click();
  await expect(page.getByText('Bienvenue. Faisons connaissance')).toBeVisible();
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

test.beforeEach(async ({ page }) => {
  // Every request must stay on the app's own origin: no health data leaves the device.
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['localhost', '127.0.0.1'].includes(u.hostname) && u.protocol.startsWith('http')) throw new Error('External request: ' + r.url());
  });
});

test('full journey: onboarding, daily log, persistence, lock, pregnancy switch, delete', async ({ page }) => {
  await createAccount(page);
  await page.getByRole('button', { name: 'Nous essayons de concevoir' }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByLabel('Prénom ou surnom').fill('Iscar test');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: 'Pilule combinée' }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByLabel('Premier jour des dernières règles').fill(iso(-10));
  await page.getByLabel('Durée habituelle du cycle').fill('29');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: 'Rectocolite hémorragique (RCH)' }).click();
  await page.getByPlaceholder('Médicament').fill('Stelara (ustekinumab)');
  await page.getByPlaceholder('Médicament').press('Enter');
  await expect(page.getByText('Stelara (ustekinumab)')).toBeVisible();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: 'Commencer' }).click();

  // Dashboard: cycle day 11 from declared length, flagged as approximate
  await expect(page.getByRole('heading', { name: /Iscar test/ })).toBeVisible();
  await expect(page.getByText('11', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Basé sur ta durée habituelle')).toBeVisible();
  await expect(page.getByText(/Estimation approximative/)).toBeVisible();
  await expect(page.getByText(/consultation préconceptionnelle avec ton gastro-entérologue/)).toBeVisible();
  await noHorizontalScroll(page);

  // Daily questionnaire: contextual (digestive follow-up for RCH), autosave
  await page.getByText('Ton questionnaire du jour').click();
  await expect(page.getByRole('heading', { name: 'Suivi digestif' })).toBeVisible();
  await page.getByRole('button', { name: 'Bien', exact: true }).click();
  await page.getByRole('button', { name: /^Fatigue/ }).click();
  await page.getByRole('button', { name: /^Fatigue/ }).click(); // modéré
  await expect(page.getByText('✓ Enregistré')).toBeVisible();
  await noHorizontalScroll(page);

  // Reload → locked → wrong password refused → right password restores data
  await page.reload();
  await page.getByLabel('Mot de passe').fill('mauvais mot de passe');
  await page.getByRole('button', { name: 'Déverrouiller' }).click();
  await expect(page.getByText('Mot de passe incorrect.')).toBeVisible();
  await page.getByLabel('Mot de passe').fill(PW);
  await page.getByRole('button', { name: 'Déverrouiller' }).click();
  await page.getByRole('link', { name: 'Accueil' }).click();
  await expect(page.getByText('Journal du jour complété')).toBeVisible();
  await expect(page.getByText(/Fatigue · ●● ·/)).toBeVisible();

  // Weekly review reflects only real data
  await page.getByText('Bilan de la semaine').click();
  await expect(page.getByText(/tu as renseigné 1 jour sur/)).toBeVisible();
  await expect(page.getByText(/fatigue \(une fois\)/)).toBeVisible();

  // Calendar: period shown, details for today
  await page.getByRole('link', { name: 'Calendrier' }).click();
  await expect(page.locator('.cal button.day.period').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Mes cycles' }).click();
  await expect(page.getByText(/il en faut au moins 3|Aucun cycle complet/)).toBeVisible();

  // Positive pregnancy test → pregnancy mode
  await page.goto('/#/suivi/jour/' + iso(0));
  await page.getByRole('link', { name: 'Mon suivi' }).waitFor();
  await page.goto('/#/profil');
  await page.getByRole('button', { name: 'Je suis enceinte' }).click();
  // implausible dating (10 days) is refused, a realistic LMP is accepted
  await expect(page.getByText(/durée de grossesse inhabituelle/)).toBeVisible();
  await page.getByRole('dialog').getByLabel('Date des dernières règles').fill(iso(-40));
  await expect(page.getByText(/5 SA \+ 5 j aujourd’hui/)).toBeVisible();
  await page.getByRole('button', { name: 'Confirmer et passer en mode grossesse' }).click();
  await expect(page.getByRole('heading', { name: 'Ma grossesse' })).toBeVisible();
  await expect(page.getByText('5 SA + 5 j').first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Grossesse' })).toBeVisible();
  await expect(page.getByText('Échographie du 1er trimestre').first()).toBeVisible();

  // Delete everything → back to account creation
  await page.goto('/#/profil');
  await page.getByLabel('Confirmation de suppression').fill('SUPPRIMER');
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Créer ton espace' })).toBeVisible();
});

test('no data at all: nothing invented, app not blocked', async ({ page }) => {
  await createAccount(page);
  for (let i = 0; i < 6; i++) await page.getByRole('button', { name: 'Passer' }).click();
  await expect(page.getByText('Commençons par tes règles')).toBeVisible();
  await expect(page.getByText(/Sans cette date, aucune prévision/)).toBeVisible();
  await page.goto('/#/suivi');
  await page.getByRole('tab', { name: 'Symptômes' }).click();
  await expect(page.getByText('Aucun symptôme renseigné')).toBeVisible();
  await page.getByRole('tab', { name: 'Bilans' }).click();
  await page.getByText(/Semaine du/).first().click();
  await expect(page.getByText(/Rien n’est encore renseigné|Aucune donnée/)).toBeVisible();
  await page.goto('/#/calendrier');
  await page.getByRole('tab', { name: 'Ovulation' }).click();
  await expect(page.getByText('Aucun cycle enregistré')).toBeVisible();
  await noHorizontalScroll(page);
});

test('positive test in the journal proposes pregnancy mode', async ({ page }) => {
  await createAccount(page);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByLabel('Premier jour des dernières règles').fill(iso(-33));
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /Continuer|Commencer/ }).click();
  await expect(page.getByText(/Tes règles sont attendues depuis 5 jours/)).toBeVisible();
  await page.getByRole('link', { name: 'Noter un test' }).click();
  await page.getByRole('group', { name: 'As-tu fait un test de grossesse ?' }).getByRole('button', { name: 'Positif' }).click();
  await page.getByRole('button', { name: 'Passer en mode grossesse' }).click();
  await expect(page.getByText(/4 SA \+ 5 j aujourd’hui/)).toBeVisible();
  await page.getByRole('button', { name: 'Confirmer et passer en mode grossesse' }).click();
  await page.getByRole('link', { name: 'Accueil' }).click();
  await expect(page.getByText('4 SA + 5 j')).toBeVisible();
  await expect(page.getByText(/Terme estimé/)).toBeVisible();
});

test('demo mode is clearly labelled and separate', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /données fictives/ }).click();
  await expect(page.getByText(/MODE DÉMONSTRATION/)).toBeVisible();
  await expect(page.getByRole('heading', { name: /Camille \(démo\)/ })).toBeVisible();
  await page.getByRole('link', { name: 'Calendrier' }).click();
  await page.getByRole('tab', { name: 'Ovulation' }).click();
  await page.getByRole('button', { name: 'Cycle précédent' }).click();
  await expect(page.getByText(/Ovulation : confirmée par vos observations|Ovulation : potentiellement détectée/)).toBeVisible();
  await page.getByRole('button', { name: 'Quitter' }).click();
  await expect(page.getByRole('heading', { name: 'Créer ton espace' })).toBeVisible();
  await noHorizontalScroll(page);
});
