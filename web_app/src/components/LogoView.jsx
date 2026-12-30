import { useState } from 'react'
import { Spinner } from './ui.jsx'

// A picture imprint, with a spinner while it downloads. children go on top of it (the red ✕).
export function LogoPicture({ url, alt, isLoadingUrl, children }) {
  const [finished, setFinished] = useState({ url: null, ok: false }) // the last picture that loaded or failed
  const isFinished = finished.url === url
  return (
    <div className="logo-picture">
      {url && (
        <img
          src={url} alt={alt} hidden={isFinished && !finished.ok}
          onLoad={() => setFinished({ url, ok: true })} onError={() => setFinished({ url, ok: false })}
        />
      )}
      {(url ? !isFinished : isLoadingUrl) && <Spinner />}
      {(url ? isFinished && !finished.ok : !isLoadingUrl) && <p className="muted">The picture couldn’t be loaded.</p>}
      {children}
    </div>
  )
}

export default function LogoView({ logo, imageUrl, isLoadingImage }) {
  return (
    <article className="stack">
      {logo.name && <h2 className="logo-name">{logo.name}</h2>}
      {logo.type === 'picture' ? (
        <LogoPicture url={imageUrl} alt={logo.name || 'Logo'} isLoadingUrl={isLoadingImage} />
      ) : (
        <p className="imprint-text">{logo.text}</p>
      )}
      <p>Plate: {logo.plateNumbers.join(', ')}</p>
      {logo.description && <p className="keep-lines">Description: {logo.description}</p>}
    </article>
  )
}
