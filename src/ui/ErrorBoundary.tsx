import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error('[Vegan Life]', error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ padding: 24, maxWidth: 560, margin: '40px auto' }} className="card">
        <h1>Un problème est survenu</h1>
        <p>L’écran n’a pas pu s’afficher. Vos données enregistrées ne sont pas affectées.</p>
        <pre style={{ whiteSpace: 'pre-wrap', fontSize: 12 }} className="muted">{this.state.error.message}</pre>
        <button className="btn btn-primary" onClick={() => location.assign(location.pathname.split('#')[0])}>Recharger</button>
      </div>
    );
  }
}
