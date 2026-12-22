/** Names a page for the scenery: its first path segment, or `experiment` for a single one. */
export function pageView(pathname: string): string {
  const [section = 'home', slug] = pathname.split('/').filter(Boolean)
  return section === 'experiments' && slug ? 'experiment' : section
}
