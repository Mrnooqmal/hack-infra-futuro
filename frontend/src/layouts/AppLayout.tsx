import { useCallback, useState, type ReactNode } from 'react';
import { Drawer, type Crumb } from '../components/ui';
import { Header } from '../components/shell/Header';
import { Sidebar } from '../components/shell/Sidebar';
import { isFocusLayout } from '../config';
import {
  NAV_FOOTER,
  NAV_GROUPS,
  availableGroups,
  availableItems,
  countItems,
  type NavItemId,
} from '../constants/navigation';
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
  children: ReactNode;
};

const GROUPS = isFocusLayout ? availableGroups(NAV_GROUPS) : NAV_GROUPS;
const FOOTER = isFocusLayout ? availableItems(NAV_FOOTER) : NAV_FOOTER;
const SHOW_NAV = !isFocusLayout || countItems(GROUPS, FOOTER) > 1;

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
  const sidebarProps = { groups: GROUPS, footer: FOOTER, activeId };

  return (
    <div className={styles.app}>
      <Header
        modules={GROUPS}
        showNav={SHOW_NAV}
        showDataStamp={!isFocusLayout}
        onNavigate={onNavigate}
        user={TEXTS.user}
        crumbs={crumbs}
        navOpen={navOpen}
        onToggleNav={() => setNavOpen((open) => !open)}
        {...headerProps}
      />
      <div className={styles.body}>
        {SHOW_NAV && navOpen && (
          <div className={styles.sidebarDesktop}>
            <Sidebar layout="expanded" onNavigate={onNavigate} {...sidebarProps} />
          </div>
        )}
        <main className={styles.main}>{children}</main>
      </div>
      {SHOW_NAV && (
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
      )}
    </div>
  );
};
