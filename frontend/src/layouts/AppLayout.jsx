import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Button } from 'primereact/button';
import { Sidebar } from 'primereact/sidebar';
import { Menu } from 'primereact/menu';
import { Toast } from 'primereact/toast';
import { AppearancePanel } from '../components/AppearancePanel';
import { useAuth } from '../contexts/AuthContext';
import { menus, menuGroups, canAccess, roleName } from '../app/menu';
import { errorMessage } from '../services/api';
export function AppLayout() {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false),
    [mobile, setMobile] = useState(false),
    [appearance, setAppearance] = useState(false);
  const profile = useRef(null),
    toast = useRef(null);
  const location = useLocation();
  const current = menus.find((m) => m.path === location.pathname);
  const [groups, setGroups] = useState({ master: true, administrator: true });
  useEffect(() => {
    if (current?.group) setGroups((g) => ({ ...g, [current.group]: true }));
  }, [current?.group]);
  const visibleMenus = menus.filter((m) => canAccess(user, m));
  const link = (m) => (
    <NavLink
      key={m.path}
      title={m.label}
      to={m.path}
      onClick={() => setMobile(false)}
    >
      <i className={m.icon} />
      <span>{m.label}</span>
    </NavLink>
  );
  const links = (surface, compact = false) => (
    <nav aria-label="Menu utama">
      {visibleMenus.filter((m) => !m.group).map(link)}
      {menuGroups.map((group) => {
        const children = visibleMenus.filter((m) => m.group === group.key);
        if (!children.length) return null;
        const expanded = groups[group.key] && !compact,
          id = 'nav-' + surface + '-' + group.key;
        return (
          <div className="nav-group" key={group.key}>
            <button
              type="button"
              className={
                'nav-group-toggle ' +
                (current?.group === group.key ? 'has-active' : '')
              }
              title={group.label}
              aria-expanded={expanded}
              aria-controls={id}
              onClick={() => {
                if (compact) {
                  setCollapsed(false);
                  setGroups((g) => ({ ...g, [group.key]: true }));
                } else setGroups((g) => ({ ...g, [group.key]: !g[group.key] }));
              }}
            >
              <i className={group.icon} />
              <span>{group.label}</span>
              <i
                className={
                  'nav-group-chevron pi ' +
                  (expanded ? 'pi-chevron-down' : 'pi-chevron-right')
                }
              />
            </button>
            <div id={id} className="nav-group-children" hidden={!expanded}>
              {children.map(link)}
            </div>
          </div>
        );
      })}
    </nav>
  );
  async function exit() {
    try {
      await logout();
    } catch (e) {
      toast.current.show({
        severity: 'error',
        summary: 'Keluar gagal',
        detail: errorMessage(e),
      });
    }
  }
  return (
    <div className={'app-shell ' + (collapsed ? 'collapsed' : '')}>
      <aside className="desktop-sidebar">
        <div className="brand">
          <b className="brand-mark">P</b>
          <div>
            <strong>PRIKAS</strong>
            <small>Kas Kecil</small>
          </div>
        </div>
        <div className="nav-caption">RUANG KERJA</div>
        {links('desktop', collapsed)}
        <div className="sidebar-foot">
          <i className="pi pi-shield" />
          <span>Data simulasi penelitian</span>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="flex items-center gap-3">
            <Button
              className="desktop-toggle"
              icon={
                collapsed
                  ? 'pi pi-angle-double-right'
                  : 'pi pi-angle-double-left'
              }
              text
              rounded
              aria-label="Perkecil atau perluas sidebar"
              onClick={() => setCollapsed((v) => !v)}
            />
            <Button
              className="mobile-toggle"
              icon="pi pi-bars"
              text
              rounded
              aria-label="Buka menu"
              onClick={() => setMobile(true)}
            />
            <span className="topbar-title">
              PRIKAS - Sistem Pendukung Keputusan
            </span>
          </div>
          <div className="flex gap-2 items-center">
            <Button
              icon="pi pi-palette"
              text
              rounded
              aria-label="Pengaturan Tampilan"
              onClick={() => setAppearance(true)}
            />
            <Button
              text
              className="profile-button"
              aria-label="Buka menu profil"
              aria-haspopup="true"
              aria-controls="profile-menu"
              onClick={(e) => profile.current.toggle(e)}
            >
              <span className="avatar">{user.name[0]}</span>
              <span className="profile-name">
                {user.name}
                <small>{roleName(user)}</small>
              </span>
              <i className="pi pi-angle-down" />
            </Button>
            <Menu
              id="profile-menu"
              popup
              ref={profile}
              model={[
                { label: user.username, disabled: true },
                {
                  label: 'Pengaturan Tampilan',
                  icon: 'pi pi-palette',
                  command: () => setAppearance(true),
                },
                { separator: true },
                { label: 'Keluar', icon: 'pi pi-sign-out', command: exit },
              ]}
            />
          </div>
        </header>
        <main className="content">
          <div className="breadcrumb">
            <i className="pi pi-home" />
            <span>/</span>
            <span>{current?.label || 'Halaman'}</span>
          </div>
          <Outlet />
        </main>
        <footer>
          PT Rajasa Group <span>PRIKAS - Tahap fondasi</span>
        </footer>
      </div>
      <Sidebar
        visible={mobile}
        onHide={() => setMobile(false)}
        header="PRIKAS - Kas Kecil"
      >
        {links('mobile')}
      </Sidebar>
      <AppearancePanel
        visible={appearance}
        onHide={() => setAppearance(false)}
      />
      <Toast ref={toast} />
    </div>
  );
}
