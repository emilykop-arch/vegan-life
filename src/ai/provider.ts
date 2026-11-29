/**
 * Fournisseurs d'IA optionnels et interchangeables.
 *
 * L'application fonctionne entièrement sans IA : l'assistant culinaire local
 * (règles déterministes) est toujours disponible. Un fournisseur ne sert qu'à
 * reformuler ou proposer des idées de cuisine. Il ne calcule jamais de
 * nutriments : toute recette proposée est relue par la personne, puis ses
 * apports sont calculés par le moteur local à partir de CIQUAL.
 *
 * La clé éventuelle reste sur l'appareil (IndexedDB) et n'est envoyée qu'au
 * fournisseur choisi.
 */

export type AiProviderId = 'none' | 'anthropic' | 'ollama';

export interface AiConfig {
  provider: AiProviderId;
  apiKey?: string;
  model?: string;
  /** Pour Ollama : adresse du serveur local. */
  baseUrl?: string;
}

export const DEFAULT_AI_CONFIG: AiConfig = { provider: 'none' };
export const AI_CONFIG_KEY = 'ai-config';

export const PROVIDERS: { id: AiProviderId; label: string; description: string; defaultModel?: string; needsKey: boolean }[] = [
  { id: 'none', label: 'Aucun (assistant local uniquement)', description: 'Aucune donnée ne quitte l’appareil. L’assistant fonctionne avec ses règles et ton carnet de recettes.', needsKey: false },
  { id: 'ollama', label: 'Ollama (modèle libre en local)', description: 'Gratuit et open source : un modèle installé sur ton ordinateur ou ton réseau local. Aucune donnée envoyée sur Internet.', defaultModel: 'llama3.1', needsKey: false },
  { id: 'anthropic', label: 'Claude (Anthropic)', description: 'Service payant à l’usage, avec ta propre clé API. Les messages de l’assistant sont envoyés à Anthropic.', defaultModel: 'claude-opus-5-5', needsKey: true },
];

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export class AiError extends Error {}

/** Consignes communes, imposées quel que soit le fournisseur. */
export const SYSTEM_PROMPT = `Tu es l'assistant culinaire de l'application Vegan Life. Tu réponds en français, de façon chaleureuse et concise.
Règles impératives :
- Cuisine 100 % végétale : aucun ingrédient d'origine animale (ni viande, poisson, œuf, lait, beurre, crème, fromage, miel, gélatine).
- Ne parle jamais de calories, d'objectif calorique, de perte de poids, de poids, de mensurations ni de réduction des portions.
- Ne juge jamais un aliment ou une journée (pas de « bon », « mauvais », « sain », « à éviter », pas de note).
- Ne donne aucun chiffre nutritionnel ni taux d'absorption : l'application calcule elle-même les apports à partir de la table CIQUAL. Si on te demande des valeurs, invite à consulter la fiche de la recette ou de l'aliment.
- Respecte strictement les allergies, intolérances et exclusions indiquées.
- Si tu proposes une recette, utilise exactement ce format pour qu'elle puisse être importée :
Titre de la recette
Pour N personnes
Ingrédients
- quantité unité ingrédient
Préparation
1. étape`;

export async function complete(config: AiConfig, system: string, turns: ChatTurn[], signal?: AbortSignal): Promise<string> {
  if (config.provider === 'anthropic') return completeAnthropic(config, system, turns, signal);
  if (config.provider === 'ollama') return completeOllama(config, system, turns, signal);
  throw new AiError('Aucun fournisseur d’IA configuré.');
}

async function completeAnthropic(config: AiConfig, system: string, turns: ChatTurn[], signal?: AbortSignal): Promise<string> {
  if (!config.apiKey) throw new AiError('Clé API manquante (Profil > Assistant IA).');
  // Appel direct depuis le navigateur avec la clé de la personne : elle reste sur l'appareil
  // et n'est transmise qu'à Anthropic.
  // Chargé à la demande : le SDK n'alourdit pas l'application pour qui n'utilise pas d'IA.
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey: config.apiKey, dangerouslyAllowBrowser: true });
  try {
    const res = await client.beta.messages.create(
      {
        model: config.model || 'claude-opus-5-5',
        max_tokens: 16000,
        output_config: { effort: 'low' },
        // Si le modèle principal décline, l'API réessaie sur un modèle de repli adapté.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system,
        messages: turns.map((t) => ({ role: t.role, content: t.content })),
      },
      { signal },
    );
    if (res.stop_reason === 'refusal') throw new AiError('Le modèle a décliné cette demande. Reformule-la ou utilise l’assistant local.');
    const text = res.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n').trim();
    if (!text) throw new AiError('Réponse vide du fournisseur.');
    return text;
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Anthropic.AuthenticationError) throw new AiError('Clé API refusée par Anthropic.');
    if (e instanceof Anthropic.RateLimitError) throw new AiError('Limite de requêtes atteinte, réessaie dans un moment.');
    if (e instanceof Anthropic.BadRequestError) throw new AiError(`Requête refusée : ${e.message}`);
    if (e instanceof Anthropic.APIError) throw new AiError(`Erreur du service (${e.status ?? 'réseau'}).`);
    throw new AiError('Impossible de joindre le fournisseur.');
  }
}

async function completeOllama(config: AiConfig, system: string, turns: ChatTurn[], signal?: AbortSignal): Promise<string> {
  const base = (config.baseUrl || 'http://localhost:11434').replace(/\/$/, '');
  let res: Response;
  try {
    res = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: config.model || 'llama3.1', stream: false, messages: [{ role: 'system', content: system }, ...turns] }),
      signal,
    });
  } catch {
    throw new AiError(`Ollama injoignable à ${base}. Vérifie qu’il tourne et qu’il autorise cette origine (OLLAMA_ORIGINS).`);
  }
  if (!res.ok) throw new AiError(`Ollama a répondu ${res.status}.`);
  const data = (await res.json()) as { message?: { content?: string } };
  const text = data.message?.content?.trim();
  if (!text) throw new AiError('Réponse vide d’Ollama.');
  return text;
}

/** Contexte de profil transmis au fournisseur (préférences culinaires uniquement). */
export function profileContext(p: { allergies: string[]; intolerances: string[]; avoid: string[]; disliked: string[]; liked: string[]; equipment: string[]; household: number }): string {
  const parts = [
    p.allergies.length && `Allergies : ${p.allergies.join(', ')}.`,
    p.intolerances.length && `Intolérances : ${p.intolerances.join(', ')}.`,
    p.avoid.length && `À exclure : ${p.avoid.join(', ')}.`,
    p.disliked.length && `N'aime pas : ${p.disliked.join(', ')}.`,
    p.liked.length && `Aime : ${p.liked.join(', ')}.`,
    p.equipment.length && `Équipement : ${p.equipment.join(', ')}.`,
    `Foyer : ${p.household} personne(s).`,
  ].filter(Boolean);
  return parts.join(' ');
}
