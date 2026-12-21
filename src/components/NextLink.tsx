// A link on to the next section, styled like the scroll hint. Each section
// renders two: one under its window (wide screens) and one at the end of its
// text (stacked layouts); CSS shows the right one.
export function NextLink({ href, label, place }: { href: string; label: string; place: 'view' | 'text' }) {
  return (
    <a className={`next next--${place}`} href={href} style={place === 'view' ? { width: 'var(--win-w)' } : undefined}>
      {label}
    </a>
  )
}
