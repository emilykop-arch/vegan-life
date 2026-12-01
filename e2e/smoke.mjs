// Test de fumée navigateur : parcourt toutes les pages sur un iPhone émulé,
// effectue quelques actions clés et échoue en cas d'erreur JavaScript.
// Usage : npm run build && npx vite preview --port 4173 & node e2e/smoke.mjs [dossier-captures]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// Playwright est préinstallé globalement dans l'environnement de développement ; sinon : npm i -D playwright
const { chromium, devices } = require('playwright');
import { mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const BASE = process.env.VL_URL ?? 'http://localhost:4173/';
const OUT = process.argv[2] ?? 'e2e/screenshots';
mkdirSync(OUT, { recursive: true });
// Caméra factice : un flux vidéo montrant un code-barres EAN-13 (produit allemand de test).
const FAKE_CAM = 'e2e/fixtures/ean-de.mjpeg';
if (!existsSync(FAKE_CAM)) execFileSync('python3', ['e2e/make-barcode.py', '400000000001', 'e2e/fixtures/ean-de']);
const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${FAKE_CAM}`] });
const ctx = await browser.newContext({ ...devices['iPhone 13'], permissions: ['camera'] });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
page.on('dialog', (d) => d.accept());
const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push(`✓ ${name}`); } catch (e) { results.push(`✗ ${name} : ${e.message.split('\n')[0]}`); await page.screenshot({ path: `${OUT}/echec-${results.length}.png` }).catch(() => {}); }
};
const go = async (hash) => { await page.goto(BASE + '#' + hash); await page.waitForLoadState('networkidle'); };
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });

// Réponse factice d'Open Food Facts (le réseau du poste de test n'y a pas accès) : on teste l'interface, pas les données.
let lastSearchUrl = '';
await page.route('**/search.openfoodfacts.org/search**', (route) => { lastSearchUrl = decodeURIComponent(route.request().url()); return route.fulfill({ json: { hits: [
  { code: '3760000000001', product_name: 'Tofu fumé bio', brands: ['xx:Marque Test'], countries: 'en:france', ingredients_analysis_tags: ['en:vegan'] },
  { code: '4000000000099', product_name_de: 'Räuchertofu Natur', brands: ['xx:Testmarke'], countries: 'en:germany', ingredients_analysis_tags: ['en:vegan'] },
  { code: '3760000000002', product_name: 'Fromage blanc', brands: ['xx:Laitier'], ingredients_analysis_tags: ['en:non-vegan'] },
] } }); });
await page.route('**/world.openfoodfacts.org/api/v2/product/4000000000013.json**', (route) => route.fulfill({ json: { status: 1, product: { code: '4000000000013', product_name_de: 'Seitan Bratstücke', brands: 'Testmarke', labels_tags: ['en:vegan'], nutriments: { proteins_100g: 24, iron_100g: 0.002 } } } }));
await page.route('**/world.openfoodfacts.org/api/v2/product/3760000000031.json**', (route) => route.fulfill({ json: { status: 0, status_verbose: 'product not found' } }));
await page.route('**/world.openfoodfacts.org/api/v2/product/3760000000001.json**', (route) => route.fulfill({ json: { status: 1, product: { code: '3760000000001', product_name: 'Tofu fumé bio', brands: 'Marque Test', nutriments: { proteins_100g: 15 } } } }));

const RECIPE = `Dahl express
Pour 2 personnes
Ingrédients
200 g lentilles corail
400 ml lait de coco
1 oignon
1 c. à café de curcuma
Préparation
1. Faire revenir l'oignon.
2. Ajouter le reste et cuire 20 minutes.`;

await step('Accueil (carnet vide)', async () => { await go('/'); await page.getByText('Qu’est-ce qu’on mange ?').waitFor(); await shot('01-accueil'); });
await step('Recettes : aucune recette préconçue', async () => { await go('/recettes'); await page.getByText('Ton carnet est vide').waitFor(); await shot('02-recettes-vide'); });
await step('Importer ma recette', async () => {
  await page.getByRole('button', { name: 'Importer' }).first().click();
  await page.locator('.sheet textarea').fill(RECIPE);
  await page.getByRole('button', { name: 'Analyser' }).click();
  await page.getByRole('button', { name: 'Enregistrer' }).first().click();
  await page.getByText('Dahl express').first().waitFor();
});
await step('Saisie de recette retrouvée après fermeture de l’app', async () => {
  await go('/recettes/nouvelle');
  await page.getByLabel('Nom', { exact: true }).fill('Porridge cacao');
  await page.getByPlaceholder('200 g de lentilles corail').fill("80 g de flocons d'avoine\n10 g de cacao maigre\n20 g de purée d'amande");
  await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
  await page.getByText("↳ Flocons d'avoine", { exact: true }).waitFor();
  await page.getByText(/↳ Cacao maigre en poudre/).waitFor();
  await page.getByText(/↳ Purée d'amande/).waitFor();
  await page.waitForTimeout(800);
  // L'iPhone ferme l'app : on recharge tout, sans avoir appuyé sur « Enregistrer ».
  await page.goto('about:blank');
  await go('/recettes/nouvelle');
  await page.getByTestId('draft-restored').waitFor();
  if ((await page.getByLabel('Nom', { exact: true }).inputValue()) !== 'Porridge cacao') throw new Error('nom non retrouvé');
  await page.getByText(/↳ Purée d'amande/).waitFor();
  await shot('03b-brouillon');
  await page.getByRole('button', { name: 'Enregistrer' }).first().click();
  await page.getByRole('heading', { name: 'Porridge cacao' }).waitFor();
  await go('/recettes/nouvelle');
  if (await page.getByTestId('draft-restored').count()) throw new Error('brouillon non effacé après enregistrement');
});
await step('Fiche recette : nutriments par portion calculés', async () => {
  await go('/recettes'); await page.getByText('Dahl express').first().click();
  await page.getByText(/Protéines/).first().waitFor();
  await shot('03-recette');
});
await step('Ajouter la recette au journal du jour en un geste', async () => {
  await page.getByRole('button', { name: 'Ajouter à aujourd’hui' }).click();
  await page.getByText(/1 part ajoutée à ton journal/).waitFor();
  await shot('03b-recette-ajoutee');
});
await step('Nutri Track : la recette est comptée', async () => { await go('/nutritrack?vue=journal'); await page.getByText(/Dahl express/).first().waitFor({ timeout: 8000 }); await shot('04-journal'); });
await step('Produit de marque : recherche (réponse factice) et ajout', async () => {
  await go('/aliments');
  await page.getByRole('button', { name: /Produit de marque/ }).click();
  await page.getByPlaceholder(/Nom ou marque/).fill('tofu fumé');
  await page.getByRole('button', { name: 'Chercher' }).click();
  await page.getByText('Tofu fumé bio').waitFor();
  if (!lastSearchUrl.includes('en:germany') || !lastSearchUrl.includes('en:france')) throw new Error('recherche limitée à un seul pays : ' + lastSearchUrl);
  await page.getByText('Räuchertofu Natur').waitFor();
  await page.getByText(/Testmarke · Allemagne/).waitFor();
  if (await page.getByText('Fromage blanc').count()) throw new Error('produit non végétalien affiché');
  await shot('07b-marques');
  await page.getByText('Tofu fumé bio').click();
  await page.getByText(/Tofu fumé bio \(Marque Test\)/).first().waitFor();
});
await step('Scanner un paquet avec la caméra (lecteur WebAssembly, comme sur iPhone)', async () => {
  await go('/aliments');
  await page.getByRole('button', { name: /Produit de marque/ }).click();
  await page.getByRole('button', { name: 'Scanner un paquet' }).click();
  await page.getByTestId('barcode-scanner').waitFor();
  const card = page.getByTestId('scanned-product');
  await card.getByText('Seitan Bratstücke').waitFor({ timeout: 20000 });
  await card.getByText('Label vegan').waitFor();
  await card.getByText(/4000000000013/).waitFor();
  await shot('07c-scan');
  await card.getByRole('button', { name: 'Ajouter ce produit' }).click();
  await page.getByText(/Seitan Bratstücke/).first().waitFor();
});
await step('Scanner : caméra refusée, photo du code-barres, produit inconnu → saisie manuelle proposée', async () => {
  await page.goto('about:blank'); await go('/aliments');
  await page.getByRole('button', { name: /Produit de marque/ }).waitFor();
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('refus', 'NotAllowedError')); });
  await page.getByRole('button', { name: /Produit de marque/ }).click();
  await page.getByRole('button', { name: 'Scanner un paquet' }).click();
  await page.getByText(/accès à la caméra a été refusé/).waitFor();
  await page.getByLabel('Photo du code-barres').setInputFiles('e2e/fixtures/ean-fr.png');
  const card = page.getByTestId('scanned-product');
  await card.getByText(/3760000000031/).waitFor({ timeout: 20000 });
  await card.getByText(/absent d’Open Food Facts/).waitFor();
  await card.getByRole('button', { name: 'Le saisir depuis l’étiquette' }).waitFor();
});
await step('Produit de marque saisi depuis l’étiquette, ajouté au journal', async () => {
  await go('/nutritrack?vue=journal');
  await page.getByRole('button', { name: 'Ajouter' }).first().click();
  await page.getByRole('button', { name: 'Chercher un produit de marque' }).click();
  await page.getByRole('button', { name: /Le saisir depuis l’étiquette/ }).click();
  await page.getByLabel('Nom du produit').fill('Yaourt soja nature');
  await page.getByLabel('Marque').fill('Marque Y');
  await page.getByLabel('Protéines (g)').fill('4,2');
  await page.getByLabel('Calcium (mg)').fill('120');
  await page.getByRole('button', { name: 'Enregistrer le produit' }).click();
  await page.locator('.sheet').getByRole('button', { name: /^Ajouter$/ }).click();
  await page.getByText(/Yaourt soja nature/).first().waitFor();
});
await step('Profil : âge, sexe et poids pour les repères', async () => {
  await go('/profil');
  await page.getByLabel('Âge').fill('34');
  await page.getByLabel('Sexe').selectOption('female');
  await page.getByLabel('Poids (kg)').fill('60');
  await page.getByText('Pour 60 kg : 50 g par jour.').waitFor();
});
await step('Jauges du jour dans le journal', async () => {
  await go('/nutritrack?vue=journal');
  await page.getByRole('heading', { name: 'Repères du jour' }).waitFor();
  const prot = page.getByTestId('gauge-protein');
  await prot.getByText(/\/ 50 g/).waitFor();
  const now = Number(await prot.getByRole('meter').getAttribute('aria-valuenow'));
  if (!(now > 0 && now <= 100)) throw new Error('jauge protéines incohérente : ' + now);
  await page.getByTestId('gauge-carbs').getByText(/part de l’énergie/).waitFor();
  await page.getByTestId('gauge-zinc').getByText(/\/ 11 mg/).waitFor();
  await page.getByTestId('gauge-fiber').scrollIntoViewIfNeeded();
  await shot('04b-jauges');
});
await step('Jauges sur l’accueil', async () => { await go('/'); await page.getByTestId('gauge-protein').waitFor(); await shot('04c-accueil-jauges'); });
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
await step('Planning : ajouter ma recette', async () => {
  await go('/planning');
  await page.getByRole('button', { name: /Ajouter un repas Dîner/ }).first().click();
  await page.locator('.sheet').getByText('Dahl express').click();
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
  for (const h of ['/', '/nutritrack', '/nutritrack?vue=proteines', '/aliments/ciqual%3A20587']) {
    await go(h);
    const t = (await page.textContent('body')).toLowerCase();
    if (/calori|kcal/.test(t)) throw new Error(`mot trouvé sur ${h}`);
  }
});

await browser.close();
console.log(results.join('\n'));
if (errors.length) console.log('\nErreurs JavaScript :\n' + [...new Set(errors)].join('\n'));
process.exit(results.some((r) => r.startsWith('✗')) || errors.length ? 1 : 0);
