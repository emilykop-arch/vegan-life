// Test de fumée navigateur : parcourt toutes les pages sur un iPhone émulé,
// effectue quelques actions clés et échoue en cas d'erreur JavaScript.
// Usage : npm run build && npx vite preview --port 4173 & node e2e/smoke.mjs [dossier-captures]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// Playwright est préinstallé globalement dans l'environnement de développement ; sinon : npm i -D playwright
const { chromium, devices } = require('playwright');
import { mkdirSync } from 'node:fs';

const BASE = process.env.VL_URL ?? 'http://localhost:4173/';
const OUT = process.argv[2] ?? 'e2e/screenshots';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices['iPhone 13'] });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
page.on('dialog', (d) => d.accept());
const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push(`✓ ${name}`); } catch (e) { results.push(`✗ ${name} : ${e.message.split('\n')[0]}`); }
};
const go = async (hash) => { await page.goto(BASE + '#' + hash); await page.waitForLoadState('networkidle'); };
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });

await step('Accueil', async () => { await go('/'); await page.getByText('Qu’est-ce qu’on mange ?').waitFor(); await shot('01-accueil'); });
await step('Qu’est-ce qu’on mange propose une recette', async () => { await page.getByText('Qu’est-ce qu’on mange ?').click(); await page.getByText('Touche pour voir la recette').waitFor(); });
await step('Recettes : 12 recettes de départ', async () => { await go('/recettes'); await page.getByText('Dahl de lentilles corail', { exact: false }).first().waitFor(); await shot('02-recettes'); });
await step('Fiche recette : nutriments par portion calculés', async () => {
  await page.getByText('Dahl de lentilles corail', { exact: false }).first().click();
  await page.getByText(/Protéines/).first().waitFor();
  await shot('03-recette');
});
await step('Ajout au journal depuis une recette', async () => {
  await page.getByRole('button', { name: /J’ai mangé ça/ }).click();
  await page.locator('.sheet').getByRole('button', { name: /Ajouter/ }).last().click();
});
await step('Nutri Track : journal du jour non vide', async () => { await go('/nutritrack?vue=journal'); await page.getByText(/Dahl/).first().waitFor({ timeout: 8000 }); await shot('04-journal'); });
await step('Nutri Track : minéraux', async () => { await go('/nutritrack?vue=mineraux'); await page.getByText('Fer').first().waitFor(); await shot('05-mineraux'); });
await step('Détail nutriment fer', async () => { await go('/nutritrack/iron'); await page.getByRole('heading', { name: 'Références nutritionnelles' }).waitFor(); await shot('06-fer'); });
await step('Aliments : recherche « lentille »', async () => { await go('/aliments?q=lentille'); await page.getByText(/Lentille/).first().waitFor(); await shot('07-aliments'); });
await step('Fiche aliment', async () => { await page.locator('a[href*="/aliments/ciqual"]').first().click(); await page.getByText(/Ajouter au journal/).waitFor(); await shot('08-fiche-aliment'); });
await step('Assistant : ingrédients disponibles', async () => {
  await go('/assistant');
  const input = page.locator('input').first();
  for (const w of ['lentilles corail', 'oignon', 'lait de coco', 'riz', 'carottes']) { await input.fill(w); await input.press('Enter'); }
  await page.getByText('Dans ton carnet').waitFor();
  await page.getByText('Idée : un bol composé').waitFor();
  await shot('09-assistant');
});
await step('Assistant : substitutions', async () => { await page.getByRole('tab', { name: 'Substitutions' }).click(); await page.getByPlaceholder(/Quel ingrédient/).fill('oeuf'); await page.getByText('Remplacer : Œuf').waitFor(); await shot('10-substitutions'); });
await step('Assistant : discussion locale', async () => {
  await page.getByRole('tab', { name: 'Discussion' }).click();
  await page.getByLabel('Message').fill('Par quoi remplacer la crème ?');
  await page.getByRole('button', { name: 'Envoyer' }).click();
  await page.getByText('Pour remplacer crème').waitFor();
});
await step('Planning : semaine thématique', async () => {
  await go('/planning');
  await page.getByRole('button', { name: /Semaine thématique/ }).click();
  await page.getByRole('button', { name: 'Ajouter ces repas au planning' }).click();
  await page.locator('.plan-item').first().waitFor();
  await shot('11-planning');
});
await step('Planning → liste de courses', async () => { await page.getByRole('button', { name: /Liste de courses/ }).click(); await page.getByText(/ajouté/).waitFor(); });
await step('Courses : articles présents', async () => { await go('/courses'); await page.locator('input[type=checkbox]').first().waitFor(); await shot('12-courses'); });
await step('Budget', async () => { await go('/budget'); await page.getByText('Noter un prix').waitFor(); await shot('13-budget'); });
await step('Encyclopédie', async () => { await go('/apprendre'); await page.getByText('Qu’est-ce que la biodisponibilité ?').click(); await page.getByText('Teneur et absorption').waitFor(); await shot('14-apprendre'); });
await step('Profil', async () => { await go('/profil'); await page.getByText('Assistant IA (facultatif)').waitFor(); await shot('15-profil'); });
await step('Mode sombre', async () => { await page.emulateMedia({ colorScheme: 'dark' }); await go('/'); await shot('16-accueil-sombre'); await page.emulateMedia({ colorScheme: 'light' }); });
await step('Pas de défilement horizontal', async () => {
  for (const h of ['/', '/recettes', '/nutritrack', '/planning', '/courses', '/aliments', '/assistant', '/budget', '/profil']) {
    await go(h);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 1) throw new Error(`${h} déborde de ${over}px`);
  }
});
await step('Aucun mot « calorie » affiché', async () => {
  for (const h of ['/', '/nutritrack', '/nutritrack?vue=proteines', '/recettes/seed-dahl', '/aliments/ciqual%3A20587']) {
    await go(h);
    const t = (await page.textContent('body')).toLowerCase();
    if (/calori|kcal/.test(t)) throw new Error(`mot trouvé sur ${h}`);
  }
});

await browser.close();
console.log(results.join('\n'));
if (errors.length) console.log('\nErreurs JavaScript :\n' + [...new Set(errors)].join('\n'));
process.exit(results.some((r) => r.startsWith('✗')) || errors.length ? 1 : 0);
