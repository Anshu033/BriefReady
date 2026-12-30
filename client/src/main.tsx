import { StrictMode, Component, lazy, Suspense, useEffect, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation, Link } from 'react-router-dom';
import { Toaster } from 'sonner';
import { MotionConfig } from 'framer-motion';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import './index.css';
import { useAuth, useTheme } from './store';
import { api } from './services/api';
import { Button, Skeleton } from './components/ui';
import { AppLayout, ProjectLayout } from './components/Layout';

const Landing = lazy(() => import('./pages/Landing'));
const Auth = lazy(() => import('./pages/Auth'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const NewProject = lazy(() => import('./pages/NewProject'));
const Analysis = lazy(() => import('./pages/Analysis'));
const Editor = lazy(() => import('./pages/Editor'));
const Requirements = lazy(() => import('./pages/Requirements'));
const Risks = lazy(() => import('./pages/Risks'));
const Dependencies = lazy(() => import('./pages/Dependencies'));
const Impact = lazy(() => import('./pages/Impact'));
const Versions = lazy(() => import('./pages/Versions'));
const Settings = lazy(() => import('./pages/Settings'));
const Profile = lazy(() => import('./pages/Profile'));

class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  componentDidUpdate(prev: { resetKey: string }) { if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: false }); }
  render() {
    if (!this.state.error) return this.props.children;
    return <div className="p-10 text-center"><h1 className="text-xl font-semibold">This screen failed to load</h1><p className="text-muted my-3">Your saved data is unaffected.</p><Button onClick={() => window.location.reload()}>Reload</Button></div>;
  }
}

function Private({ children }: { children: ReactNode }) {
  const { token, user, load } = useAuth();
  const location = useLocation();
  useEffect(() => { if (token && !user) void load(); }, [token, user, load]);
  if (!token) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return children;
}

function App() {
  const theme = useTheme((s) => s.theme);
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <ErrorBoundary resetKey={pathname}>
      <Suspense fallback={<div className="p-8"><Skeleton rows={5} /></div>}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="/app" element={<Private><AppLayout /></Private>}>
            <Route index element={<Dashboard />} />
            <Route path="new" element={<NewProject />} />
            <Route path="settings" element={<Settings />} />
            <Route path="profile" element={<Profile />} />
            <Route path="projects/:id" element={<ProjectLayout />}>
              <Route index element={<Analysis />} />
              <Route path="editor" element={<Editor />} />
              <Route path="requirements" element={<Requirements />} />
              <Route path="risks" element={<Risks />} />
              <Route path="dependencies" element={<Dependencies />} />
              <Route path="impact" element={<Impact />} />
              <Route path="versions" element={<Versions />} />
            </Route>
          </Route>
          <Route path="*" element={<div className="p-16 text-center"><h1 className="text-2xl font-semibold mb-3">Page not found</h1><Link className="text-blue" to="/">Go home</Link></div>} />
        </Routes>
      </Suspense>
      <Toaster theme={theme} position="bottom-right" richColors closeButton />
    </ErrorBoundary>
  );
}

// Start waking the API as soon as the page opens, before the user logs in.
void api.get('/health').catch(() => {});

createRoot(document.getElementById('root')!).render(
  <StrictMode><MotionConfig reducedMotion="user"><BrowserRouter><App /></BrowserRouter></MotionConfig></StrictMode>,
);
