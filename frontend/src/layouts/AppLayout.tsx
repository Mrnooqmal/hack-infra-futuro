import { useCallback, useState, type ReactNode } from 'react';
import { Drawer, type Crumb } from '../components/ui';
import { Header } from '../components/shell/Header';
import { Sidebar } from '../components/shell/Sidebar';
import { isFocusLayout } from '../config';
import { NAV_FOOTER, NAV_GROUPS, type NavItemId } from '../constants/navigation';
import { TEXTS } from '../constants/texts';
import styles from './AppLayout.module.css';

type AppLayoutProps = {
  activeId: NavItemId;
  onNavigate: (id: NavItemId) => void;
  crumbs: Crumb[];
  communes: string[];
  commune: string;
  onCommuneChange: (commune: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  onHome: () => void;
  children: ReactNode;
};

export const AppLayout = ({
  activeId,
  onNavigate,
  crumbs,
  children,
  ...headerProps
}: AppLayoutProps) => {
  const [navOpen, setNavOpen] = useState(false);
  const closeNav = useCallback(() => setNavOpen(false), []);
  const navigateAndClose = useCallback(
    (id: NavItemId) => {
      onNavigate(id);
      closeNav();
    },
    [onNavigate, closeNav],
  );
  const sidebarProps = { groups: NAV_GROUPS, footer: NAV_FOOTER, activeId };

  return (
    <div className={styles.app}>
      <Header
        modules={NAV_GROUPS}
        showModulesMenu={!isFocusLayout}
        showDataStamp={!isFocusLayout}
        onNavigate={onNavigate}
        user={TEXTS.user}
        crumbs={crumbs}
        navOpen={navOpen}
        onToggleNav={() => setNavOpen((open) => !open)}
        {...headerProps}
      />
      <div className={styles.body}>
        {navOpen && (
          <div className={styles.sidebarDesktop}>
            <Sidebar layout="expanded" onNavigate={onNavigate} {...sidebarProps} />
          </div>
        )}
        <main className={styles.main}>{children}</main>
      </div>
      <div className={styles.drawerMobile}>
        <Drawer open={navOpen} onClose={closeNav} closeLabel={TEXTS.header.closeNav}>
          <Sidebar
            layout="drawer"
            onNavigate={navigateAndClose}
            onClose={closeNav}
            {...sidebarProps}
          />
        </Drawer>
      </div>
    </div>
  );
};
