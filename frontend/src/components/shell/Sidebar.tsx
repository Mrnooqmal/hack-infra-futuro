import { X } from 'lucide-react';
import type { MouseEvent } from 'react';
import { IconButton } from '../ui';
import type { NavGroup, NavItem, NavItemId } from '../../constants/navigation';
import { TEXTS } from '../../constants/texts';
import styles from './Sidebar.module.css';

export type SidebarLayout = 'expanded' | 'rail' | 'drawer';

type SidebarProps = {
  layout: SidebarLayout;
  groups: NavGroup[];
  footer: NavItem[];
  activeId: NavItemId;
  onNavigate: (id: NavItemId) => void;
  counts?: Partial<Record<NavItemId, number>>;
  onClose?: () => void;
};

type SidebarItemProps = {
  item: NavItem;
  active: boolean;
  isRail: boolean;
  count?: number;
  onNavigate: (id: NavItemId) => void;
};

const itemLabel = (item: NavItem, count?: number) => {
  const parts = [item.label];
  if (count) parts.push(String(count));
  if (!item.available) parts.push(TEXTS.nav.unavailable);
  return parts.join(', ');
};

const SidebarItem = ({ item, active, isRail, count, onNavigate }: SidebarItemProps) => {
  const Icon = item.icon;
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    if (item.available) onNavigate(item.id);
  };
  return (
    <li>
      <a
        href={`#${item.id}`}
        className={[styles.item, isRail && styles.rail].filter(Boolean).join(' ')}
        aria-current={active ? 'page' : undefined}
        aria-disabled={item.available ? undefined : true}
        aria-label={itemLabel(item, count)}
        title={isRail || !item.available ? itemLabel(item, count) : undefined}
        onClick={handleClick}
      >
        <Icon aria-hidden className={styles.icon} />
        {!isRail && <span className={styles.label}>{item.label}</span>}
        {!isRail && Boolean(count) && <span className={styles.count}>{count}</span>}
      </a>
    </li>
  );
};

export const Sidebar = ({
  layout,
  groups,
  footer,
  activeId,
  onNavigate,
  counts = {},
  onClose,
}: SidebarProps) => {
  const isRail = layout === 'rail';
  const renderItem = (item: NavItem) => (
    <SidebarItem
      key={item.id}
      item={item}
      active={item.id === activeId}
      isRail={isRail}
      count={counts[item.id]}
      onNavigate={onNavigate}
    />
  );
  return (
    <nav aria-label={TEXTS.nav.title} className={[styles.sidebar, styles[layout]].join(' ')}>
      {layout === 'drawer' && onClose && (
        <div className={styles.drawerHead}>
          <span className={styles.drawerTitle}>{TEXTS.nav.title}</span>
          <IconButton label={TEXTS.header.closeNav} icon={<X aria-hidden />} onClick={onClose} />
        </div>
      )}
      {groups.map((group) => (
        <div key={group.title} className={styles.group}>
          {isRail ? (
            <span aria-hidden className={styles.divider} />
          ) : (
            <h2 className={styles.groupTitle}>{group.title}</h2>
          )}
          <ul className={styles.list}>{group.items.map(renderItem)}</ul>
        </div>
      ))}
      <span className={styles.spacer} />
      <div className={styles.footer}>
        <ul className={styles.list}>{footer.map(renderItem)}</ul>
        {!isRail && <span className={styles.note}>{TEXTS.nav.dataNote}</span>}
      </div>
    </nav>
  );
};
