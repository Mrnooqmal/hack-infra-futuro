import { ChevronDown, LayoutGrid, MapPin } from 'lucide-react';
import { useCallback } from 'react';
import { Button, MenuHeading, MenuItem, Popover } from '../ui';
import type { NavGroup, NavItemId } from '../../constants/navigation';
import { TEXTS } from '../../constants/texts';
import styles from './Header.module.css';

export type HeaderMenuId = 'modules' | 'commune' | 'commune-mobile' | 'search';

type MenuControl = {
  openMenu: HeaderMenuId | null;
  onToggle: (id: HeaderMenuId) => void;
  onClose: () => void;
};

type ModulesMenuProps = MenuControl & {
  groups: NavGroup[];
  onNavigate: (id: NavItemId) => void;
};

export const ModulesMenu = ({
  groups,
  onNavigate,
  openMenu,
  onToggle,
  onClose,
}: ModulesMenuProps) => {
  const open = openMenu === 'modules';
  return (
    <Popover
      open={open}
      onClose={onClose}
      size="lg"
      label={TEXTS.header.modules}
      trigger={
        <button
          type="button"
          className={styles.barButton}
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={() => onToggle('modules')}
        >
          <LayoutGrid aria-hidden className={styles.icon} />
          <span className={styles.hideBelowMd}>{TEXTS.header.modules}</span>
          <ChevronDown aria-hidden className={styles.iconSm} />
        </button>
      }
    >
      {groups
        .flatMap((group) => group.items)
        .map((item) => (
          <MenuItem
            key={item.id}
            label={item.label}
            description={item.available ? item.description : TEXTS.nav.unavailable}
            disabled={!item.available}
            onSelect={() => {
              onNavigate(item.id);
              onClose();
            }}
          />
        ))}
    </Popover>
  );
};

type CommuneMenuProps = MenuControl & {
  communes: string[];
  commune: string;
  onCommuneChange: (commune: string) => void;
  placement: 'bar' | 'context';
};

export const CommuneMenu = ({
  communes,
  commune,
  onCommuneChange,
  placement,
  openMenu,
  onToggle,
  onClose,
}: CommuneMenuProps) => {
  const id: HeaderMenuId = placement === 'bar' ? 'commune' : 'commune-mobile';
  const open = openMenu === id;
  const pick = useCallback(
    (name: string) => {
      onCommuneChange(name);
      onClose();
    },
    [onCommuneChange, onClose],
  );
  const triggerProps = {
    'aria-expanded': open,
    'aria-haspopup': 'menu' as const,
    'aria-label': `${TEXTS.header.commune}: ${commune}`,
    onClick: () => onToggle(id),
  };
  return (
    <Popover
      open={open}
      onClose={onClose}
      align="end"
      size="sm"
      label={TEXTS.header.commune}
      trigger={
        placement === 'bar' ? (
          <button type="button" className={styles.barButton} {...triggerProps}>
            <MapPin aria-hidden className={styles.icon} />
            <span className={styles.nowrap}>{commune}</span>
            <ChevronDown aria-hidden className={styles.iconSm} />
          </button>
        ) : (
          <Button
            size="sm"
            icon={<MapPin aria-hidden className={styles.iconSm} />}
            {...triggerProps}
          >
            {commune}
          </Button>
        )
      }
    >
      <MenuHeading>{TEXTS.header.commune}</MenuHeading>
      {communes.map((name) => (
        <MenuItem key={name} label={name} checked={name === commune} onSelect={() => pick(name)} />
      ))}
    </Popover>
  );
};
