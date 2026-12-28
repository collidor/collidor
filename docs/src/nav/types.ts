export interface NavItem {
  title: string;
  /** Router path (may include a `#hash`) or an absolute URL when `external`. */
  to: string;
  badge?: string;
  /** Secondary monospace label (used for component tags). */
  tag?: string;
  external?: boolean;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}
