import { Link } from 'react-router-dom';
import { Icon } from '../../ui/components';

const LINKS = [
  { to: '/assistant', icon: 'spark', label: 'Assistant culinaire', hint: 'Idées, substitutions, adaptation des recettes' },
  { to: '/planning', icon: 'calendar', label: 'Planning', hint: 'Semaine de repas, glisser-déposer' },
  { to: '/aliments', icon: 'leaf', label: 'Aliments', hint: 'Base CIQUAL, comparaisons, code-barres' },
  { to: '/apprendre', icon: 'info', label: 'Encyclopédie', hint: 'Nutrition végétale et biodisponibilité' },
  { to: '/budget', icon: 'euro', label: 'Budget', hint: 'Prix, dépenses, coût des recettes' },
  { to: '/profil', icon: 'user', label: 'Profil et réglages', hint: 'Préférences, sauvegarde, thème, IA' },
];

export function MorePage() {
  return (
    <div>
      <div className="page-header"><div><h1>Plus</h1></div></div>
      <ul className="list">
        {LINKS.map((l) => (
          <li key={l.to}>
            <Link to={l.to} className="list-item" style={{ textDecoration: 'none', color: 'inherit' }}>
              <Icon name={l.icon} />
              <div className="grow"><strong>{l.label}</strong><div className="muted" style={{ fontSize: '0.85rem' }}>{l.hint}</div></div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
