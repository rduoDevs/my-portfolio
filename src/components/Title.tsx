// A section title in the nav's monospace face, over a fine rule.
export function Title({ children }: { children: string }) {
  return (
    <header className="title">
      <h2 className="title__text">{children}</h2>
    </header>
  )
}
