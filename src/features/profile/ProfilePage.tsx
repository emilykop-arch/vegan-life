import { useEffect, useRef, useState } from 'react';
import { useFoods, useProfile, useSetting, type Theme } from '../../state/app';
import { TagInput } from '../../ui/components';
import type { Budget, CookTime, DietType, Profile } from '../../db/schema';
import { backupFilename, exportBackup, importBackup, LAST_BACKUP_KEY, requestPersistentStorage } from '../../db/backup';
import { db } from '../../db/db';
import { AiSettings } from '../assistant/AiSettings';
import { ageBandFor } from '../../references/referenceValues';

const ALLERGENS = ['arachide', 'fruits à coque', 'soja', 'gluten', 'sésame', 'moutarde', 'céleri', 'lupin', 'sulfites'];
const EQUIPMENT = ['plaques', 'four', 'micro-ondes', 'mixeur', 'robot', 'cuiseur vapeur', 'autocuiseur', 'airfryer', 'wok', 'blender'];
const CUISINES = ['méditerranéenne', 'indienne', 'asiatique', 'mexicaine', 'libanaise', 'africaine', 'française', 'japonaise'];

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ProfilePage() {
  const [profile, update] = useProfile();
  const [theme, setTheme] = useSetting<Theme>('theme', 'system');
  const [lastBackup, setLastBackup] = useSetting<string | null>(LAST_BACKUP_KEY, null);
  const [persisted, setPersisted] = useState<boolean | 'unsupported' | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { meta } = useFoods();

  useEffect(() => {
    if (navigator.storage?.persisted) navigator.storage.persisted().then(setPersisted);
    else setPersisted('unsupported');
  }, []);

  const set = <K extends keyof Profile>(k: K) => (v: Profile[K]) => update({ [k]: v } as Partial<Profile>);

  const doExport = async () => {
    const backup = await exportBackup();
    downloadJson(backupFilename(), backup);
    await setLastBackup(new Date().toISOString());
    setMsg('Sauvegarde téléchargée. Conserve le fichier dans un endroit sûr (iCloud Drive, ordinateur…).');
  };

  const doImport = async (file: File, mode: 'replace' | 'merge') => {
    const text = await file.text();
    if (mode === 'replace' && !confirmReplace()) return;
    const res = await importBackup(text, mode);
    setMsg(res.ok ? `Restauration terminée : ${res.counts.recipes} recettes, ${res.counts.journal} entrées de journal.` : res.error);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Profil et préférences</h1>
          <p>Ces informations restent sur cet appareil et servent à personnaliser les suggestions.</p>
        </div>
      </div>

      <div className="grid grid-2">
        <section className="card">
          <h2>Alimentation</h2>
          <label className="field">
            <span>Prénom ou pseudo (facultatif)</span>
            <input className="input" value={profile.displayName ?? ''} onChange={(e) => update({ displayName: e.target.value })} />
          </label>
          <label className="field">
            <span>Type d’alimentation</span>
            <select className="input" value={profile.diet} onChange={(e) => update({ diet: e.target.value as DietType })}>
              <option value="vegan">Végétalienne</option>
              <option value="vegetarian">Végétarienne</option>
              <option value="flexitarian">Flexitarienne, en transition</option>
              <option value="other">Autre</option>
            </select>
          </label>
          <div className="field">
            <span>Allergies</span>
            <TagInput value={profile.allergies} onChange={set('allergies')} placeholder="Ajouter puis Entrée" suggestions={ALLERGENS} />
          </div>
          <div className="field">
            <span>Intolérances</span>
            <TagInput value={profile.intolerances} onChange={set('intolerances')} placeholder="ex. FODMAP, fructose" />
          </div>
          <div className="field">
            <span>Aliments appréciés</span>
            <TagInput value={profile.liked} onChange={set('liked')} placeholder="ex. pois chiches, mangue" />
          </div>
          <div className="field">
            <span>Aliments détestés</span>
            <TagInput value={profile.disliked} onChange={set('disliked')} placeholder="ex. coriandre" />
          </div>
          <div className="field">
            <span>Ingrédients à éviter (autres raisons)</span>
            <TagInput value={profile.avoid} onChange={set('avoid')} placeholder="ex. huile de palme" />
          </div>
        </section>

        <section className="card">
          <h2>Cuisine au quotidien</h2>
          <div className="field">
            <span>Cuisines préférées</span>
            <TagInput value={profile.cuisines} onChange={set('cuisines')} suggestions={CUISINES} placeholder="Ajouter une cuisine" />
          </div>
          <label className="field">
            <span>Budget alimentaire</span>
            <select className="input" value={profile.budget} onChange={(e) => update({ budget: e.target.value as Budget })}>
              <option value="tight">Serré</option>
              <option value="moderate">Modéré</option>
              <option value="comfortable">Confortable</option>
            </select>
          </label>
          <label className="field">
            <span>Temps disponible pour cuisiner (en semaine)</span>
            <select className="input" value={profile.cookTime} onChange={(e) => update({ cookTime: e.target.value as CookTime })}>
              <option value="express">Moins de 15 min</option>
              <option value="short">15 à 30 min</option>
              <option value="medium">30 à 60 min</option>
              <option value="long">J’aime prendre mon temps</option>
            </select>
          </label>
          <label className="field">
            <span>Personnes au foyer</span>
            <input className="input" type="number" min={1} max={20} value={profile.household} onChange={(e) => update({ household: Math.max(1, Number(e.target.value) || 1) })} />
          </label>
          <div className="field">
            <span>Équipements disponibles</span>
            <TagInput value={profile.equipment} onChange={set('equipment')} suggestions={EQUIPMENT} placeholder="Ajouter un équipement" />
          </div>
        </section>

        <section className="card">
          <h2>Mes repères</h2>
          <p className="muted">Ces informations servent uniquement à calculer les repères des jauges du jour (Anses 2021, EFSA 2017). Elles restent sur ton appareil. Le poids sert seulement au repère en protéines : il n’est jamais suivi et aucun historique n’est gardé.</p>
          <label className="field">
            <span>Âge</span>
            <NumberField label="Âge" value={profile.age} min={1} max={120} integer onCommit={(age) => update({ age, ageBand: ageBandFor(age) })} />
            {profile.age !== undefined && profile.age < 18 && <small className="muted">Les repères affichés sont ceux des adultes : ils ne s’appliquent pas avant 18 ans.</small>}
          </label>
          <label className="field">
            <span>Sexe</span>
            <select className="input" value={profile.referenceSex} aria-label="Sexe" onChange={(e) => update({ referenceSex: e.target.value as Profile['referenceSex'] })}>
              <option value="unspecified">Je ne précise pas</option>
              <option value="female">Femme</option>
              <option value="male">Homme</option>
            </select>
          </label>
          <label className="field">
            <span>Poids (kg)</span>
            <NumberField label="Poids (kg)" value={profile.weightKg} min={20} max={300} onCommit={(weightKg) => update({ weightKg })} />
            <small className="muted">Repère protéines = 0,83 g par kg et par jour (EFSA).{profile.weightKg ? ` Pour ${profile.weightKg} kg : ${Math.round(0.83 * profile.weightKg)} g par jour.` : ''}</small>
          </label>
          <label className="field">
            <span>Repère du zinc</span>
            <select className="input" value={profile.zincPhytates ?? 900} onChange={(e) => update({ zincPhytates: Number(e.target.value) as 300 | 600 | 900 })}>
              <option value={900}>Alimentation riche en céréales complètes et légumineuses (le plus courant en vegan)</option>
              <option value={600}>Consommation moyenne de céréales complètes et légumineuses</option>
              <option value={300}>Peu de céréales complètes et de légumineuses</option>
            </select>
            <small className="muted">Les phytates de ces aliments réduisent l’absorption du zinc : l’EFSA fixe un repère plus élevé quand on en mange beaucoup.</small>
          </label>
          {profile.referenceSex === 'female' && (
            <label className="field">
              <span>Situation pour les références en fer</span>
              <select className="input" value={profile.ironProfile ?? ''} onChange={(e) => update({ ironProfile: (e.target.value || undefined) as Profile['ironProfile'] })}>
                <option value="">Je ne précise pas</option>
                <option value="low-losses">Pertes menstruelles faibles à modérées</option>
                <option value="high-losses">Pertes menstruelles élevées</option>
                <option value="postmenopausal">Après la ménopause</option>
              </select>
            </label>
          )}
          <label className="checkbox">
            <input type="checkbox" checked={profile.showNutritionSummary} onChange={(e) => update({ showNutritionSummary: e.target.checked })} />
            Afficher les jauges du jour sur l’accueil
          </label>
        </section>

        <section className="card">
          <h2>Apparence</h2>
          <div className="tabs" role="radiogroup" aria-label="Thème">
            {(['system', 'light', 'dark'] as Theme[]).map((t) => (
              <button key={t} className={theme === t ? 'active' : ''} onClick={() => setTheme(t)} role="radio" aria-checked={theme === t}>
                {{ system: 'Automatique', light: 'Clair', dark: 'Sombre' }[t]}
              </button>
            ))}
          </div>
        </section>

        <section className="card">
          <h2>Sauvegarde de mes données</h2>
          <p>Toutes tes données (recettes, journal, planning, courses, préférences) sont enregistrées uniquement sur cet appareil.</p>
          <p className="muted">
            Dernière sauvegarde : {lastBackup ? new Date(lastBackup).toLocaleString('fr-FR') : 'jamais'}.{' '}
            Stockage protégé : {persisted === true ? 'oui' : persisted === 'unsupported' ? 'non disponible sur ce navigateur' : 'non'}.
          </p>
          {(!lastBackup || Date.now() - new Date(lastBackup).getTime() > 30 * 86400000) && (
            <p className="notice warn">{lastBackup ? 'Ta dernière sauvegarde date de plus de 30 jours.' : 'Aucune sauvegarde exportée pour l’instant.'} Pense à en ranger une copie dans tes fichiers.</p>
          )}
          <div className="row">
            <button className="btn btn-primary" onClick={doExport}>Exporter une sauvegarde</button>
            <button className="btn" onClick={() => fileRef.current?.click()}>Restaurer…</button>
            {persisted !== true && persisted !== 'unsupported' && (
              <button className="btn" onClick={async () => setPersisted(await requestPersistentStorage())}>Protéger le stockage</button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              const merge = window.confirm('Fusionner avec les données actuelles ?\n\nOK : fusionner (les éléments importés remplacent ceux qui ont le même identifiant).\nAnnuler : choisir de tout remplacer.');
              await doImport(f, merge ? 'merge' : 'replace');
            }}
          />
          {msg && <p className="notice" style={{ marginTop: 12 }}>{msg}</p>}
          <p className="muted" style={{ marginTop: 12, fontSize: '0.85rem' }}>
            Sur iPhone, ajoute Vegan Life à l’écran d’accueil (Partager → Sur l’écran d’accueil) : Safari peut effacer les données des sites non installés après plusieurs semaines sans visite.
          </p>
        </section>

        <AiSettings />

        <section className="card">
          <h2>Sources des données</h2>
          {meta ? (
            <>
              <p>
                Composition nutritionnelle : <strong>{meta.citation}</strong> Fichier {meta.file}, {meta.plantFoods} aliments végétaux retenus.
              </p>
              <p className="muted" style={{ fontSize: '0.85rem' }}>
                Copie récupérée le {new Date(meta.retrievedAt).toLocaleDateString('fr-FR')} depuis le dépôt Open Food Facts (empreinte SHA-256 {meta.sha256.slice(0, 12)}…). Site officiel : <a href={meta.officialSite} target="_blank" rel="noreferrer">ciqual.anses.fr</a>. {meta.notes}
              </p>
            </>
          ) : (
            <p className="muted">Chargement…</p>
          )}
          <p className="muted" style={{ fontSize: '0.85rem' }}>Références nutritionnelles : Anses 2021 (vitamines et minéraux), EFSA 2017 (protéines, fibres). Produits du commerce : Open Food Facts (ODbL), interrogé depuis ton navigateur.</p>
        </section>

        <section className="card">
          <h2>Principes de Vegan Life</h2>
          <p>Pas de calories, pas de poids, pas de note attribuée aux aliments ni aux journées. Les apports affichés sont des estimations à partir de tables de composition et ne mesurent pas l’absorption réelle. Vegan Life ne pose aucun diagnostic : pour toute question de santé, parles-en à un·e professionnel·le.</p>
          <button
            className="btn btn-danger btn-sm"
            onClick={async () => {
              if (!window.confirm('Effacer définitivement le journal nutritionnel de cet appareil ? Pense à exporter une sauvegarde avant.')) return;
              await db.journal.clear();
              setMsg('Journal effacé.');
            }}
          >
            Effacer mon journal
          </button>
        </section>
      </div>
    </div>
  );
}

function confirmReplace() {
  return window.confirm('Remplacer toutes les données actuelles par celles du fichier ? Cette action est irréversible.');
}

/** Champ numérique : garde la saisie en cours, n'enregistre qu'une valeur valide (ou rien si vidé). */
function NumberField({ label, value, min, max, integer, onCommit }: { label: string; value?: number; min: number; max: number; integer?: boolean; onCommit: (v: number | undefined) => void }) {
  const [text, setText] = useState(value === undefined ? '' : String(value).replace('.', ','));
  const parse = (t: string) => {
    const v = Number(t.trim().replace(',', '.'));
    if (!t.trim() || !Number.isFinite(v) || v < min || v > max) return undefined;
    return integer ? Math.round(v) : Math.round(v * 10) / 10;
  };
  // Resynchronise si la valeur enregistrée change ailleurs (chargement, restauration).
  useEffect(() => { if (parse(text) !== value) setText(value === undefined ? '' : String(value).replace('.', ',')); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <input className="input" type="text" inputMode={integer ? 'numeric' : 'decimal'} aria-label={label} value={text}
      onChange={(e) => { setText(e.target.value); const v = parse(e.target.value); if (v !== undefined || !e.target.value.trim()) onCommit(v); }}
      onBlur={() => { const v = parse(text); setText(v === undefined ? '' : String(v).replace('.', ',')); onCommit(v); }} />
  );
}
