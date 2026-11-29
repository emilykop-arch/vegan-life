import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import type { PantryItem, Recipe } from '../../db/schema';
import { useFoods, useProfile, useSetting } from '../../state/app';
import { Icon, TagInput } from '../../ui/components';
import { isoDate } from '../../engine/averages';
import { parseRecipeText } from '../../engine/recipeParser';
import { parsedToRecipe } from '../recipes/ImportRecipeSheet';
import { expiringSoon } from '../shopping/antiWaste';
import { AI_CONFIG_KEY, DEFAULT_AI_CONFIG, AiError, complete, profileContext, SYSTEM_PROMPT, type AiConfig, type ChatTurn } from '../../ai/provider';
import { checkRecipe, compatibleOptions, composeBowl, detectIntent, findSubstitutions, SUBSTITUTIONS, suggestFromIngredients, type Substitution } from './assistantLogic';

type Tab = 'ingredients' | 'substitutions' | 'adapter' | 'discussion';

export function AssistantPage() {
  const [params] = useSearchParams();
  const recipeParam = params.get('recette');
  const [tab, setTab] = useState<Tab>(recipeParam ? 'adapter' : 'ingredients');
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Assistant culinaire</h1>
          <p>Des idées à partir de ce que tu as, des substitutions expliquées et des recettes adaptées à ton profil.</p>
        </div>
      </div>
      <div className="tabs" role="tablist">
        {([['ingredients', 'Avec ce que j’ai'], ['substitutions', 'Substitutions'], ['adapter', 'Adapter une recette'], ['discussion', 'Discussion']] as [Tab, string][]).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      {tab === 'ingredients' && <IngredientsTab leftovers={params.get('mode') === 'restes'} />}
      {tab === 'substitutions' && <SubstitutionsTab />}
      {tab === 'adapter' && <AdaptTab initialId={recipeParam ?? undefined} />}
      {tab === 'discussion' && <ChatTab />}
    </div>
  );
}

function useSaveRecipeText() {
  const { foods } = useFoods();
  const nav = useNavigate();
  return async (text: string) => {
    const parsed = parseRecipeText(text);
    if (!parsed.ingredients.length) return false;
    const r = parsedToRecipe(parsed, foods, 'assistant');
    await db.recipes.put({ ...r, tags: [...r.tags, 'assistant'] });
    nav(`/recettes/${r.id}/modifier?import=1`);
    return true;
  };
}

function IngredientsTab({ leftovers }: { leftovers: boolean }) {
  const [profile] = useProfile();
  const recipes = useLiveQuery(() => db.recipes.toArray(), [], [] as Recipe[]);
  const pantry = useLiveQuery(() => db.pantry.toArray(), [], [] as PantryItem[]);
  const [items, setItems] = useState<string[]>([]);
  const prefilled = useRef(false);
  const save = useSaveRecipeText();
  const urgent = useMemo(() => expiringSoon(pantry, isoDate(new Date())), [pantry]);

  useEffect(() => {
    if (leftovers && !prefilled.current && pantry.length) {
      prefilled.current = true;
      setItems((urgent.length ? urgent : pantry).map((p) => p.name));
    }
  }, [leftovers, pantry, urgent]);

  const suggestions = useMemo(() => suggestFromIngredients(recipes, items, profile), [recipes, items, profile]);
  const bowl = useMemo(() => composeBowl(items, profile), [items, profile]);

  return (
    <div className="stack">
      <section className="card">
        <label className="field">
          <span>Ingrédients disponibles (Entrée pour ajouter)</span>
          <TagInput value={items} onChange={setItems} placeholder="ex. lentilles, carottes, riz" />
        </label>
        <div className="row">
          <button className="btn btn-sm" onClick={() => setItems([...new Set([...items, ...pantry.map((p) => p.name)])])} disabled={!pantry.length}><Icon name="box" size={16} /> Ajouter mes stocks</button>
          {urgent.length > 0 && <button className="btn btn-sm" onClick={() => setItems([...new Set([...items, ...urgent.map((p) => p.name)])])}>Produits à utiliser vite ({urgent.length})</button>}
          {items.length > 0 && <button className="btn btn-sm btn-ghost" onClick={() => setItems([])}>Effacer</button>}
        </div>
        <p className="muted" style={{ fontSize: '0.8rem', marginTop: 8 }}>Sel, poivre, huile, ail, épices et herbes sont supposés disponibles. Les recettes contenant un de tes allergènes ou exclusions sont écartées.</p>
      </section>

      {items.length > 0 && (
        <section>
          <div className="section-title"><h2>Dans ton carnet</h2><small className="muted">{suggestions.length} recette{suggestions.length > 1 ? 's' : ''}</small></div>
          {suggestions.length === 0 ? <p className="muted">Aucune recette de ton carnet ne correspond à moins de 3 ingrédients près.</p> : (
            <ul className="list">
              {suggestions.slice(0, 12).map((s) => (
                <li key={s.recipe.id} className="list-item">
                  <div className="grow">
                    <Link to={`/recettes/${s.recipe.id}`}><strong>{s.recipe.name}</strong></Link>
                    <div className="muted" style={{ fontSize: '0.85rem' }}>
                      {s.missing.length === 0 ? 'Tu as tout ce qu’il faut.' : `Il manque : ${s.missing.join(', ')}`}
                      {s.check.missingEquipment.length > 0 && ` · Équipement : ${s.check.missingEquipment.join(', ')}`}
                      {s.check.dislikes.length > 0 && ` · Contient : ${s.check.dislikes.join(', ')} (que tu n’aimes pas)`}
                    </div>
                  </div>
                  <span className={`chip ${s.missing.length === 0 ? 'chip-green' : ''}`}>{s.have.length}/{s.have.length + s.missing.length}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {bowl && (
        <section className="card">
          <div className="section-title"><h2>Idée : un bol composé</h2><span className="chip chip-info">Proposition par règles</span></div>
          <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', margin: 0 }}>{bowl.recipeText}</pre>
          <p className="muted" style={{ fontSize: '0.82rem' }}>Quantités indicatives, à ajuster. Les apports seront calculés après enregistrement, à partir des aliments CIQUAL liés.</p>
          <button className="btn btn-primary" onClick={() => save(bowl.recipeText)}><Icon name="plus" size={18} /> Enregistrer et vérifier</button>
        </section>
      )}
    </div>
  );
}

function SubstitutionCard({ sub, profile }: { sub: Substitution; profile: ReturnType<typeof useProfile>[0] }) {
  const ok = compatibleOptions(sub, profile);
  const hidden = sub.options.length - ok.length;
  return (
    <section className="card">
      <h3 style={{ marginTop: 0 }}>Remplacer : {sub.from}</h3>
      <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {ok.map((o) => (
          <li key={o.to}>
            <strong>{o.to}</strong>{o.bestFor && <span className="chip" style={{ marginLeft: 6 }}>{o.bestFor}</span>}
            <div style={{ fontSize: '0.9rem' }}><span className="muted">En cuisine : </span>{o.culinary}</div>
            <div style={{ fontSize: '0.9rem' }}><span className="muted">Côté nutriments : </span>{o.nutrition}</div>
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="muted" style={{ fontSize: '0.8rem' }}>{hidden} option{hidden > 1 ? 's' : ''} masquée{hidden > 1 ? 's' : ''} car incompatible{hidden > 1 ? 's' : ''} avec ton profil.</p>}
    </section>
  );
}

function SubstitutionsTab() {
  const [profile] = useProfile();
  const [q, setQ] = useState('');
  const found = q.trim() ? findSubstitutions(q) : SUBSTITUTIONS;
  return (
    <div className="stack">
      <input className="input" placeholder="Quel ingrédient remplacer ? (œuf, crème, tofu, cajou…)" value={q} onChange={(e) => setQ(e.target.value)} />
      {found.length === 0 && <p className="muted">Pas encore de substitution enregistrée pour « {q} ».</p>}
      {found.map((s) => <SubstitutionCard key={s.from} sub={s} profile={profile} />)}
    </div>
  );
}

function AdaptTab({ initialId }: { initialId?: string }) {
  const [profile] = useProfile();
  const recipes = useLiveQuery(() => db.recipes.orderBy('name').toArray(), [], [] as Recipe[]);
  const [id, setId] = useState(initialId ?? '');
  const recipe = recipes.find((r) => r.id === id);
  const check = recipe ? checkRecipe(recipe, profile) : null;
  const subsByIngredient = recipe ? recipe.ingredients.map((i) => ({ ing: i.name, subs: findSubstitutions(i.name) })).filter((x) => x.subs.length) : [];
  return (
    <div className="stack">
      <select className="input" value={id} onChange={(e) => setId(e.target.value)} aria-label="Recette à adapter">
        <option value="">Choisir une recette…</option>
        {recipes.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
      </select>
      {recipe && check && (
        <>
          <section className="card">
            <h2 style={{ marginTop: 0 }}>Par rapport à ton profil</h2>
            {check.conflicts.length === 0 && check.dislikes.length === 0 && check.missingEquipment.length === 0 && <p>Rien à signaler : aucun allergène ni exclusion de ton profil détecté dans les ingrédients.</p>}
            {check.conflicts.map((c) => (
              <div key={c.ingredient} className="notice warn" style={{ marginBottom: 8 }}>
                <strong>{c.ingredient}</strong> ({c.reason})
                {c.substitutions.length ? <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{c.substitutions.map((s) => <li key={s.to}>{s.to} : {s.culinary}</li>)}</ul> : <div>Aucune substitution enregistrée : à remplacer selon ton expérience.</div>}
              </div>
            ))}
            {check.dislikes.length > 0 && <p>Contient {check.dislikes.join(', ')}, que tu as indiqué ne pas aimer.</p>}
            {check.missingEquipment.length > 0 && <p>Équipement utilisé que tu n’as pas indiqué : {check.missingEquipment.join(', ')}.</p>}
            <p className="muted" style={{ fontSize: '0.8rem' }}>La détection repose sur le nom des ingrédients : vérifie toujours les étiquettes des produits transformés.</p>
            <Link className="btn btn-sm" to={`/recettes/${recipe.id}/modifier`}><Icon name="edit" size={16} /> Modifier la recette</Link>
          </section>
          {subsByIngredient.length > 0 && <h2>Variantes possibles</h2>}
          {subsByIngredient.map((x) => x.subs.map((s) => <SubstitutionCard key={x.ing + s.from} sub={s} profile={profile} />))}
        </>
      )}
    </div>
  );
}

interface Msg extends ChatTurn {
  recipe?: boolean;
  local?: boolean;
}

function localAnswer(text: string, recipes: Recipe[], profile: ReturnType<typeof useProfile>[0]): string {
  const intent = detectIntent(text);
  if (intent.kind === 'substitute') {
    const subs = findSubstitutions(intent.ingredient);
    if (!subs.length) return `Je n’ai pas de substitution enregistrée pour « ${intent.ingredient} ». Essaie l’onglet Substitutions pour voir la liste.`;
    return subs.map((s) => `Pour remplacer ${s.from.toLowerCase()} :\n` + compatibleOptions(s, profile).map((o) => `• ${o.to} — ${o.culinary}`).join('\n')).join('\n\n');
  }
  if (intent.kind === 'cook-with') {
    const s = suggestFromIngredients(recipes, intent.ingredients, profile);
    const bowl = composeBowl(intent.ingredients, profile);
    const parts = [];
    if (s.length) parts.push('Dans ton carnet :\n' + s.slice(0, 5).map((x) => `• ${x.recipe.name}${x.missing.length ? ` (il manque ${x.missing.join(', ')})` : ' (tout est là)'}`).join('\n'));
    if (bowl) parts.push('Ou un bol composé :\n' + bowl.recipeText);
    return parts.join('\n\n') || 'Je ne trouve pas de recette correspondante dans ton carnet. Ajoute quelques ingrédients de plus, ou une légumineuse et une céréale pour composer un bol.';
  }
  return 'Sans fournisseur d’IA, je sais répondre à deux types de demandes :\n• « J’ai des lentilles, des carottes et du riz » pour des idées de recettes ;\n• « Par quoi remplacer la crème ? » pour des substitutions.\nTu peux aussi activer un fournisseur facultatif dans Profil > Assistant IA.';
}

const looksLikeRecipe = (t: string) => /ingr[ée]dients/i.test(t) && /pr[ée]paration/i.test(t);

function ChatTab() {
  const [profile] = useProfile();
  const [config] = useSetting<AiConfig>(AI_CONFIG_KEY, DEFAULT_AI_CONFIG);
  const recipes = useLiveQuery(() => db.recipes.toArray(), [], [] as Recipe[]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const save = useSaveRecipeText();
  const ai = config.provider !== 'none';

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    const next: Msg[] = [...msgs, { role: 'user', content: text }];
    setMsgs(next);
    setInput('');
    if (!ai) {
      const answer = localAnswer(text, recipes, profile);
      setMsgs([...next, { role: 'assistant', content: answer, local: true, recipe: looksLikeRecipe(answer) }]);
      return;
    }
    setBusy(true);
    try {
      const system = `${SYSTEM_PROMPT}\n\nProfil culinaire : ${profileContext(profile)}`;
      const answer = await complete(config, system, next.map(({ role, content }) => ({ role, content })));
      setMsgs([...next, { role: 'assistant', content: answer, recipe: looksLikeRecipe(answer) }]);
    } catch (e) {
      const why = e instanceof AiError ? e.message : 'Erreur inattendue.';
      const answer = localAnswer(text, recipes, profile);
      setMsgs([...next, { role: 'assistant', content: `${why}\nRéponse de l’assistant local :\n\n${answer}`, local: true, recipe: looksLikeRecipe(answer) }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <p className="notice">{ai ? 'Fournisseur d’IA activé : tes messages et tes préférences culinaires (allergies, goûts, équipement) lui sont envoyés. Aucune donnée de suivi nutritionnel n’est transmise.' : 'Mode local : aucune donnée ne quitte ton appareil.'}</p>
      {msgs.map((m, i) => (
        <div key={i} className={`chat-msg ${m.role}`}>
          {m.content}
          {m.role === 'assistant' && m.recipe && (
            <div style={{ marginTop: 8 }}>
              <button className="btn btn-sm" onClick={async () => { const ok = await save(m.content.slice(m.content.search(/\n?[^\n]*\n(?:pour \d|ingr)/i) + 1)); if (!ok) alert('Recette non reconnue.'); }}>Enregistrer cette recette et la vérifier</button>
            </div>
          )}
        </div>
      ))}
      {busy && <div className="chat-msg assistant muted">…</div>}
      <form className="row" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input className="input" style={{ flex: 1 }} value={input} onChange={(e) => setInput(e.target.value)} placeholder="J’ai des pois chiches et des épinards…" aria-label="Message" />
        <button className="btn btn-primary" disabled={!input.trim() || busy}>Envoyer</button>
      </form>
    </div>
  );
}
