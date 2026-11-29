import { HashRouter, NavLink, Route, Routes, useLocation, Link } from 'react-router-dom';
import { FoodsProvider, useBootstrap, useThemeEffect } from './state/app';
import { Icon } from './ui/components';
import { HomePage } from './features/home/HomePage';
import { RecipesPage } from './features/recipes/RecipesPage';
import { RecipeDetailPage } from './features/recipes/RecipeDetailPage';
import { RecipeEditPage } from './features/recipes/RecipeEditPage';
import { AssistantPage } from './features/assistant/AssistantPage';
import { PlannerPage } from './features/planner/PlannerPage';
import { ShoppingPage } from './features/shopping/ShoppingPage';
import { FoodsPage } from './features/foods/FoodsPage';
import { FoodDetailPage } from './features/foods/FoodDetailPage';
import { NutriTrackPage } from './features/nutritrack/NutriTrackPage';
import { NutrientDetailPage } from './features/nutritrack/NutrientDetailPage';
import { LearnPage } from './features/learn/LearnPage';
import { ProfilePage } from './features/profile/ProfilePage';
import { MorePage } from './features/home/MorePage';
import { BudgetPage } from './features/budget/BudgetPage';

export const NAV = [
  { to: '/', label: 'Accueil', icon: 'home' },
  { to: '/recettes', label: 'Recettes', icon: 'book' },
  { to: '/assistant', label: 'Assistant culinaire', icon: 'spark' },
  { to: '/planning', label: 'Planning', icon: 'calendar' },
  { to: '/courses', label: 'Courses', icon: 'cart' },
  { to: '/aliments', label: 'Aliments', icon: 'leaf' },
  { to: '/nutritrack', label: 'Nutri Track', icon: 'chart' },
  { to: '/profil', label: 'Profil', icon: 'user' },
] as const;

const NUTRI_SUB = [
  { to: '/nutritrack?vue=journal', label: 'Journal' },
  { to: '/nutritrack?vue=proteines', label: 'Protéines et fibres' },
  { to: '/nutritrack?vue=mineraux', label: 'Minéraux' },
  { to: '/nutritrack?vue=vitamines', label: 'Vitamines' },
  { to: '/nutritrack?vue=acides-gras', label: 'Acides gras' },
  { to: '/apprendre', label: 'Biodisponibilité' },
];

function Sidebar() {
  const loc = useLocation();
  return (
    <aside className="sidebar">
      <Link to="/" className="brand">
        <Icon name="leaf" size={26} /> Vegan Life
      </Link>
      <nav aria-label="Navigation principale">
        {NAV.map((n) => (
          <div key={n.to}>
            <NavLink to={n.to} end={n.to === '/'} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              <Icon name={n.icon} /> {n.label}
            </NavLink>
            {n.to === '/nutritrack' && (loc.pathname.startsWith('/nutritrack') || loc.pathname.startsWith('/apprendre')) &&
              NUTRI_SUB.map((s) => (
                <Link key={s.to} to={s.to} className="nav-link nav-sub">
                  {s.label}
                </Link>
              ))}
          </div>
        ))}
        <NavLink to="/budget" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          <Icon name="euro" /> Budget
        </NavLink>
      </nav>
    </aside>
  );
}

function TabBar() {
  const items = [NAV[0], NAV[1], NAV[6], NAV[4]];
  const loc = useLocation();
  const moreActive = !items.some((i) => (i.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(i.to)));
  return (
    <nav className="tabbar" aria-label="Navigation">
      {items.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
          <Icon name={n.icon} />
          {n.label}
        </NavLink>
      ))}
      <NavLink to="/plus" className={moreActive ? 'active' : ''}>
        <Icon name="more" />
        Plus
      </NavLink>
    </nav>
  );
}

function Shell() {
  useThemeEffect();
  const ready = useBootstrap();
  return (
    <div className="app">
      <Sidebar />
      <main>
        {!ready ? (
          <p className="muted">Chargement…</p>
        ) : (
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/recettes" element={<RecipesPage />} />
            <Route path="/recettes/nouvelle" element={<RecipeEditPage />} />
            <Route path="/recettes/:id" element={<RecipeDetailPage />} />
            <Route path="/recettes/:id/modifier" element={<RecipeEditPage />} />
            <Route path="/assistant" element={<AssistantPage />} />
            <Route path="/planning" element={<PlannerPage />} />
            <Route path="/courses" element={<ShoppingPage />} />
            <Route path="/aliments" element={<FoodsPage />} />
            <Route path="/aliments/:id" element={<FoodDetailPage />} />
            <Route path="/nutritrack" element={<NutriTrackPage />} />
            <Route path="/nutritrack/:nutrient" element={<NutrientDetailPage />} />
            <Route path="/apprendre" element={<LearnPage />} />
            <Route path="/apprendre/:topic" element={<LearnPage />} />
            <Route path="/budget" element={<BudgetPage />} />
            <Route path="/profil" element={<ProfilePage />} />
            <Route path="/plus" element={<MorePage />} />
            <Route path="*" element={<p>Page introuvable. <Link to="/">Retour à l’accueil</Link></p>} />
          </Routes>
        )}
      </main>
      <TabBar />
    </div>
  );
}

export function App() {
  return (
    <HashRouter>
      <FoodsProvider>
        <Shell />
      </FoodsProvider>
    </HashRouter>
  );
}
