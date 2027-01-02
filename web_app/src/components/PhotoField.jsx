import { LogoPicture } from './LogoView.jsx'

// A photo in a form: the picture on the left, its label and buttons (children) on the right
export default function PhotoField({ label, hasPicture, url, alt, isLoadingUrl = false, emptyText, children }) {
  return (
    <div className="photo-field" role="group" aria-label={label}>
      <div className="logo-tile">
        {hasPicture ? (
          <LogoPicture url={url} alt={alt} isLoadingUrl={isLoadingUrl} />
        ) : (
          <small className="muted">{emptyText}</small>
        )}
      </div>
      <div className="photo-actions">
        <span className="field-label">{label}</span>
        {children}
      </div>
    </div>
  )
}
