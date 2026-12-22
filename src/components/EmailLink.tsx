import { useEffect, useRef, useState } from 'react'

// The email link. It's a plain mailto: link, but on a machine with no mail
// app set up (common on Windows, for anyone who only uses webmail) clicking
// one does nothing at all. So after a click, if the page hasn't lost focus
// to a mail app within a moment, a small note appears under the link
// offering Gmail's compose window or a copy of the address instead.
const HANDOFF_MS = 700

export function EmailLink({ email, label }: { email: string; label: string }) {
  const [offer, setOffer] = useState(false)
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const onClick = () => {
    let handedOff = false
    const away = () => {
      handedOff = true
    }
    window.addEventListener('blur', away, { once: true })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      window.removeEventListener('blur', away)
      if (!handedOff && !document.hidden) setOffer(true)
    }, HANDOFF_MS)
  }

  const copy = () => {
    navigator.clipboard?.writeText(email).then(() => setCopied(true), () => {})
  }

  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`
  return (
    <span className="email">
      <a href={`mailto:${email}`} onClick={onClick}>
        {label}
      </a>
      {offer && (
        <span className="email__offer" role="status">
          no mail app?{' '}
          <a href={gmail} target="_blank" rel="noreferrer">
            open in gmail
          </a>{' '}
          or{' '}
          <button type="button" onClick={copy}>
            {copied ? 'copied' : 'copy address'}
          </button>
        </span>
      )}
    </span>
  )
}
