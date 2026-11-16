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
import { Dashboard } from '../features/dashboard/Dashboard';
import { Placeholder, StatusPage } from '../features/Placeholder';
import { AppLayout } from '../layouts/AppLayout';
import { menus } from './menu';
import { Divisions } from '../features/master/Divisions';
import { TransactionTypes } from '../features/master/TransactionTypes';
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
  return menu.roles.includes(user.role) ? (
    menu.path === '/dashboard' ? (
      <Dashboard />
    ) : menu.path === '/pengajuan-saya' ? (
      <Requests key="mine" />
    ) : menu.path === '/monitoring-pengajuan' ? (
      <Requests key="all" monitoring />
    ) : menu.path === '/approval-koreksi' ? (
      <Approvals />
    ) : menu.path === '/master/divisi-bagian' ? (
      <Divisions />
    ) : menu.path === '/master/jenis-transaksi' ? (
      <TransactionTypes />
    ) : menu.path === '/pengaturan/rating-kriteria' ? (
      <RatingCriteria />
    ) : menu.path === '/kriteria-bobot' ? (
      <WeightModels />
    ) : menu.path === '/master/pengguna' ? (
      <Users />
    ) : (
      <Placeholder menu={menu} />
    )
  ) : (
    <Navigate to="/akses-ditolak" replace />
  );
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
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route
              path="/master/unit"
              element={<Navigate to="/master/divisi-bagian" replace />}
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
