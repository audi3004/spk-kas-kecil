import { lazy, Suspense } from 'react';
const Roles = lazy(() =>
  import('../features/master/Roles').then((module) => ({
    default: module.Roles,
  })),
);
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from 'react-router-dom';
import { ProgressSpinner } from 'primereact/progressspinner';
import { useAuth } from '../contexts/AuthContext';
import { Login } from '../features/auth/Login';
const Priorities = lazy(() =>
  import('../features/priorities/Priorities').then((module) => ({
    default: module.Priorities,
  })),
);
const Dashboard = lazy(() =>
  import('../features/dashboard/Dashboard').then((module) => ({
    default: module.Dashboard,
  })),
);
import { Placeholder, StatusPage } from '../features/Placeholder';
import { AppLayout } from '../layouts/AppLayout';
import { menus, canAccess, firstMenuPath } from './menu';
import { Divisions } from '../features/master/Divisions';
import { RatingCriteria } from '../features/master/RatingCriteria';
import { WeightModels } from '../features/weights/WeightModels';
import { Approvals } from '../features/requests/Approvals';
import { Requests } from '../features/requests/Requests';
import { Users } from '../features/master/Users';
function Guard() {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <div className="status-page" role="status">
        <ProgressSpinner />
        <p>Memulihkan sesi?</p>
      </div>
    );
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
function RolePage({ menu }) {
  const { user } = useAuth();
  return canAccess(user, menu) ? (
    menu.path === '/dashboard' ? (
      <Suspense fallback={<p role="status">Memuat dashboard...</p>}>
        <Dashboard />
      </Suspense>
    ) : menu.path === '/pengajuan-saya' ? (
      <Requests />
    ) : menu.path === '/prioritas-pengajuan' ? (
      <Suspense fallback={<p role="status">Memuat prioritas...</p>}>
        <Priorities />
      </Suspense>
    ) : menu.path === '/approval-koreksi' ? (
      <Approvals />
    ) : menu.path === '/master/divisi-bagian' ? (
      <Divisions />
    ) : menu.path === '/pengaturan/rating-kriteria' ? (
      <RatingCriteria />
    ) : menu.path === '/kriteria-bobot' ? (
      <WeightModels />
    ) : menu.path === '/administrator/hak-akses' ? (
      <Suspense fallback={<p role="status">Memuat hak akses...</p>}>
        <Roles />
      </Suspense>
    ) : menu.path === '/master/pengguna' ? (
      <Users />
    ) : (
      <Placeholder menu={menu} />
    )
  ) : (
    <Navigate to="/akses-ditolak" replace />
  );
}
function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={firstMenuPath(user)} replace />;
}
export function App() {
  const { loading } = useAuth();
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            loading ? (
              <div className="status-page">Memulihkan sesi?</div>
            ) : (
              <Login />
            )
          }
        />
        <Route element={<Guard />}>
          <Route element={<AppLayout />}>
            <Route index element={<HomeRedirect />} />
            <Route
              path="/master/unit"
              element={<Navigate to="/master/divisi-bagian" replace />}
            />
            <Route
              path="/monitoring-pengajuan"
              element={<Navigate to="/pengajuan-saya" replace />}
            />
            <Route
              path="/master/jenis-transaksi"
              element={
                <Navigate
                  to="/pengaturan/rating-kriteria?kriteria=C1"
                  replace
                />
              }
            />
            <Route
              path="/master/kondisi-penilaian"
              element={
                <Navigate
                  to="/pengaturan/rating-kriteria?kriteria=C3"
                  replace
                />
              }
            />
            {menus.map((menu) => (
              <Route
                path={menu.path}
                key={menu.path}
                element={<RolePage menu={menu} />}
              />
            ))}
            <Route path="/akses-ditolak" element={<StatusPage forbidden />} />
          </Route>
        </Route>
        <Route path="*" element={<StatusPage />} />
      </Routes>
    </BrowserRouter>
  );
}
