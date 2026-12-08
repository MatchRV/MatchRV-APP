export interface SiteNavLink {
  href: '/' | '/gallery' | '/pulse' | '/ask' | '/saved' | '/inquiries';
  label: string;
  match: (pathname: string) => boolean;
}

// Consumer-only navigation links for matchrv.com (strictly excludes any /dealer or persona routes).
export const SITE_NAV_LINKS: readonly SiteNavLink[] = [
  { href: '/', label: 'Discover', match: (p) => p === '/' || p.startsWith('/rv/') || p.startsWith('/tow-fit/') },
  { href: '/gallery', label: 'Gallery', match: (p) => p.startsWith('/gallery') },
  { href: '/pulse', label: 'Market Pulse', match: (p) => p.startsWith('/pulse') },
  { href: '/ask', label: 'Ask AI', match: (p) => p.startsWith('/ask') },
  { href: '/saved', label: 'Saved', match: (p) => p.startsWith('/saved') || p.startsWith('/compare') },
  { href: '/inquiries', label: 'Inquiries', match: (p) => p.startsWith('/inquiries') || p.startsWith('/inquiry/') },
];
