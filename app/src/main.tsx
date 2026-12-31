import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router';
import './index.css';
import ErrorPage from './room/ErrorPage';
import { trackVisit } from './lib/track';

// each page is loaded when it is needed; most of them carry three.js
const Home = lazy(() => import('./room/Home'));
const Create = lazy(() => import('./room/Create'));
const Receive = lazy(() => import('./room/Receive'));
const Terms = lazy(() => import('./room/Legal').then((m) => ({ default: m.Terms })));
const Privacy = lazy(() => import('./room/Legal').then((m) => ({ default: m.Privacy })));
const NotFound = lazy(() => import('./room/NotFound'));

const router = createBrowserRouter([
  {
    element: <Suspense fallback={null}><Outlet /></Suspense>,
    errorElement: <ErrorPage />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/create/:presetId', element: <Create /> },
      { path: '/m/:token', element: <Receive /> },
      { path: '/terms', element: <Terms /> },
      { path: '/privacy', element: <Privacy /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

trackVisit();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
