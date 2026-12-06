import { ArrowLeft, PanelLeft, Search, UserRound } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Breadcrumbs, IconButton, Input, type Crumb } from '../ui';
import type { NavGroup, NavItemId } from '../../constants/navigation';
import { TEXTS } from '../../constants/texts';
import { CommuneMenu, ModulesMenu, type HeaderMenuId } from './HeaderMenus';
import styles from './Header.module.css';

export type HeaderUser = {
  role: string;
  organization: string;
};

type HeaderProps = {
  modules: NavGroup[];
  onNavigate: (id: NavItemId) => void;
  communes: string[];
  commune: string;
  onCommuneChange: (commune: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  user: HeaderUser;
  crumbs: Crumb[];
  navOpen: boolean;
  onToggleNav: () => void;
  showNav?: boolean;
  showDataStamp?: boolean;
};

const SearchField = ({
  value,
  onChange,
  size,
}: {
  value: string;
  onChange: (value: string) => void;
  size: 'md' | 'lg';
}) => (
  <Input
    type="search"
    variant="onDark"
    size={size}
    label={TEXTS.header.searchLabel}
    placeholder={TEXTS.header.searchPlaceholder}
    value={value}
    onChange={onChange}
    icon={<Search aria-hidden className={styles.iconSm} />}
    className={styles.searchField}
  />
);

const AccountBadge = ({ user }: { user: HeaderUser }) => (
  <div
    role="group"
    className={styles.account}
    aria-label={`${TEXTS.header.account}: ${user.role}, ${user.organization}`}
  >
    <UserRound aria-hidden className={styles.icon} />
    <span className={[styles.accountText, styles.hideBelowMd].join(' ')}>
      <span className={styles.accountRole}>{user.role}</span>
      <span className={styles.accountOrg}>{user.organization}</span>
    </span>
  </div>
);

const ParentLink = ({ crumbs }: { crumbs: Crumb[] }) => {
  const parent = crumbs[crumbs.length - 2];
  if (!parent?.onSelect) return <span className={styles.grow} />;
  return (
    <button type="button" className={styles.backLink} onClick={parent.onSelect}>
      <ArrowLeft aria-hidden className={styles.iconSm} />
      <span className="visually-hidden">{TEXTS.header.back}</span>
      <span className={styles.ellipsis}>{parent.label}</span>
    </button>
  );
};

export const Header = ({
  modules,
  onNavigate,
  communes,
  commune,
  onCommuneChange,
  search,
  onSearchChange,
  user,
  crumbs,
  navOpen,
  onToggleNav,
  showNav = true,
  showDataStamp = true,
}: HeaderProps) => {
  const [openMenu, setOpenMenu] = useState<HeaderMenuId | null>(null);
  const toggle = useCallback(
    (id: HeaderMenuId) => setOpenMenu((current) => (current === id ? null : id)),
    [],
  );
  const close = useCallback(() => setOpenMenu(null), []);
  const menu = { openMenu, onToggle: toggle, onClose: close };
  const communeProps = { communes, commune, onCommuneChange, ...menu };

  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <a href="#map" className={styles.barButton} aria-label={TEXTS.product.homeLabel}>
          <span className={styles.mark}>{TEXTS.product.short}</span>
          <span className={[styles.productName, styles.hideBelowMd].join(' ')}>
            {TEXTS.product.name}
          </span>
        </a>
        {showNav && (
          <div className={styles.hideBelowSm}>
            <ModulesMenu groups={modules} onNavigate={onNavigate} {...menu} />
          </div>
        )}
        <div className={[styles.search, styles.hideBelowSm].join(' ')}>
          <SearchField value={search} onChange={onSearchChange} size="md" />
        </div>
        <span className={styles.grow} />
        <div className={styles.hideFromSm}>
          <IconButton
            variant="onDark"
            label={TEXTS.header.searchLabel}
            icon={<Search aria-hidden />}
            aria-expanded={openMenu === 'search'}
            onClick={() => toggle('search')}
          />
        </div>
        <div className={styles.hideBelowSm}>
          <CommuneMenu placement="bar" {...communeProps} />
        </div>
        <AccountBadge user={user} />
      </div>

      {openMenu === 'search' && (
        <div className={[styles.mobileSearch, styles.hideFromSm].join(' ')}>
          <SearchField value={search} onChange={onSearchChange} size="lg" />
        </div>
      )}

      <nav
        aria-label={TEXTS.header.breadcrumbs}
        className={[styles.context, !showNav && styles.contextPlain].filter(Boolean).join(' ')}
      >
        {showNav && (
          <>
            <IconButton
              label={navOpen ? TEXTS.header.closeNav : TEXTS.header.openNav}
              icon={<PanelLeft aria-hidden />}
              aria-expanded={navOpen}
              onClick={onToggleNav}
            />
            <span aria-hidden className={styles.contextDivider} />
          </>
        )}
        <div className={[styles.crumbs, styles.hideBelowSm].join(' ')}>
          <Breadcrumbs items={crumbs} />
        </div>
        <div className={[styles.contextMobile, styles.hideFromSm].join(' ')}>
          <ParentLink crumbs={crumbs} />
          <CommuneMenu placement="context" {...communeProps} />
        </div>
        {showDataStamp && (
          <span className={[styles.dataStamp, styles.hideBelowMd].join(' ')}>
            {TEXTS.header.dataStamp}
          </span>
        )}
      </nav>
    </header>
  );
};
