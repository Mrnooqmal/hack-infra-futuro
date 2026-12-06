import {
  ClipboardCheck,
  Database,
  FileCheck,
  FilePen,
  FileText,
  FolderOpen,
  Layers,
  MapIcon,
  type LucideIcon,
} from 'lucide-react';
import { TEXTS } from './texts';

export type NavItemId =
  'map' | 'evaluations' | 'lands' | 'reports' | 'caseFiles' | 'drafts' | 'records' | 'sources';

export type NavItem = {
  id: NavItemId;
  label: string;
  description: string;
  icon: LucideIcon;
  available: boolean;
};

export type NavGroup = {
  title: string;
  items: NavItem[];
};

const item = (id: NavItemId, icon: LucideIcon, available = false): NavItem => ({
  id,
  icon,
  available,
  ...TEXTS.nav.items[id],
});

export const NAV_GROUPS: NavGroup[] = [
  {
    title: TEXTS.nav.groups.decide,
    items: [
      item('map', MapIcon, true),
      item('evaluations', ClipboardCheck),
      item('lands', Layers),
      item('reports', FileText),
    ],
  },
  {
    title: TEXTS.nav.groups.caseFile,
    items: [item('caseFiles', FolderOpen), item('drafts', FilePen)],
  },
  {
    title: TEXTS.nav.groups.record,
    items: [item('records', FileCheck)],
  },
];

export const NAV_FOOTER: NavItem[] = [item('sources', Database)];
