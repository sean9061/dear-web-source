import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router';
import './index.css';

// each page is loaded when it is needed; most of them carry three.js
const Home = lazy(() => import('./room/Home'));
const Create = lazy(() => import('./room/Create'));
const Receive = lazy(() => import('./room/Receive'));
const NotFound = lazy(() => import('./room/NotFound'));

const router = createBrowserRouter([
  {
    element: <Suspense fallback={null}><Outlet /></Suspense>,
    children: [
      { path: '/', element: <Home /> },
      { path: '/create/:presetId', element: <Create /> },
      { path: '/m/:token', element: <Receive /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
