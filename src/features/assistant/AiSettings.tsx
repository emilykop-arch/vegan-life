import { useState } from 'react';
import { useSetting } from '../../state/app';
import { AI_CONFIG_KEY, DEFAULT_AI_CONFIG, PROVIDERS, complete, SYSTEM_PROMPT, type AiConfig, AiError } from '../../ai/provider';

/** Réglages du fournisseur d'IA facultatif (Profil). */
export function AiSettings() {
  const [config, setConfig] = useSetting<AiConfig>(AI_CONFIG_KEY, DEFAULT_AI_CONFIG);
  const [status, setStatus] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const meta = PROVIDERS.find((p) => p.id === config.provider) ?? PROVIDERS[0];
  const update = (patch: Partial<AiConfig>) => setConfig({ ...config, ...patch });

  const test = async () => {
    setTesting(true);
    setStatus(null);
    try {
      const out = await complete(config, SYSTEM_PROMPT, [{ role: 'user', content: 'Réponds simplement « Connexion réussie ».' }]);
      setStatus(`✓ ${out.slice(0, 120)}`);
    } catch (e) {
      setStatus(e instanceof AiError ? e.message : 'Échec du test.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <section className="card section">
      <h2>Assistant IA (facultatif)</h2>
      <p className="muted" style={{ fontSize: '0.9rem' }}>
        L’application fonctionne sans IA. Un fournisseur peut enrichir l’assistant culinaire (idées, reformulations). Il ne calcule jamais tes apports : ceux-ci viennent toujours du moteur local et de la table CIQUAL.
      </p>
      <label className="field">
        <span>Fournisseur</span>
        <select className="input" value={config.provider} onChange={(e) => update({ provider: e.target.value as AiConfig['provider'], model: undefined })}>
          {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </label>
      <p className="muted" style={{ fontSize: '0.85rem' }}>{meta.description}</p>
      {config.provider !== 'none' && (
        <>
          {meta.needsKey && (
            <label className="field">
              <span>Clé API (stockée uniquement sur cet appareil)</span>
              <input className="input" type="password" autoComplete="off" value={config.apiKey ?? ''} onChange={(e) => update({ apiKey: e.target.value.trim() })} placeholder="sk-ant-…" />
            </label>
          )}
          {config.provider === 'ollama' && (
            <label className="field">
              <span>Adresse du serveur Ollama</span>
              <input className="input" value={config.baseUrl ?? ''} onChange={(e) => update({ baseUrl: e.target.value.trim() })} placeholder="http://localhost:11434" />
            </label>
          )}
          <label className="field">
            <span>Modèle</span>
            <input className="input" value={config.model ?? ''} onChange={(e) => update({ model: e.target.value.trim() || undefined })} placeholder={meta.defaultModel} />
          </label>
          <div className="row">
            <button className="btn" onClick={test} disabled={testing || (meta.needsKey && !config.apiKey)}>{testing ? 'Test…' : 'Tester la connexion'}</button>
            <button className="btn btn-ghost" onClick={() => setConfig(DEFAULT_AI_CONFIG)}>Désactiver et effacer la clé</button>
          </div>
          {status && <p className="notice" role="status" style={{ marginTop: 10 }}>{status}</p>}
          <p className="muted" style={{ fontSize: '0.8rem', marginTop: 8 }}>Ces réglages et la clé ne sont jamais inclus dans les sauvegardes exportées.</p>
        </>
      )}
    </section>
  );
}
