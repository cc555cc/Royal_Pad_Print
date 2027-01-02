import { useState } from 'react'
import PictureDialog from './PictureDialog.jsx'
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

// One logo on the customer page: the logo on the left, its plate numbers and notes on the right
export default function LogoView({ logo, imageUrl, sampleUrl, isLoadingImage }) {
  const [openPicture, setOpenPicture] = useState(null) // 'logo' or 'sample' while it is shown large
  const title = logo.name || logo.text || 'Logo'
  const hasPlates = logo.plateNumbers.length > 0

  return (
    <article className="logo-card">
      {logo.type === 'picture' ? (
        <button type="button" className="logo-tile" aria-label={`Enlarge ${title}`} onClick={() => setOpenPicture('logo')}>
          <LogoPicture url={imageUrl} alt={title} isLoadingUrl={isLoadingImage} />
        </button>
      ) : (
        <p className="logo-tile tile-text">{logo.text}</p>
      )}

      <div className="logo-details">
        {logo.name && <h2>{logo.name}</h2>}
        <div>
          {hasPlates && <small className="muted">{logo.plateNumbers.length === 1 ? 'Plate' : 'Plates'}</small>}
          {hasPlates ? (
            <ul className="plate-numbers">
              {logo.plateNumbers.map((number) => <li key={number}>{number}</li>)}
            </ul>
          ) : (
            <p className="muted">No plate yet</p>
          )}
        </div>
        {logo.description && <p className="muted keep-lines">{logo.description}</p>}
        {logo.samplePath && (
          <button type="button" className="text-button sample-button" onClick={() => setOpenPicture('sample')}>View sample</button>
        )}
      </div>

      {openPicture && (
        <PictureDialog
          title={openPicture === 'sample' ? `Sample: ${title}` : title}
          url={openPicture === 'sample' ? sampleUrl : imageUrl}
          isLoadingUrl={isLoadingImage} onClose={() => setOpenPicture(null)}
        />
      )}
    </article>
  )
}
