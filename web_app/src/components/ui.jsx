import { useEffect, useId, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'

export function TopBar({ title, back = true, children }) {
  const navigate = useNavigate()
  const location = useLocation()
  // 'default' = the page was opened directly, so there is nothing to go back to
  const goBack = () => (location.key === 'default' ? navigate('/') : navigate(-1))
  return (
    <header className="top-bar">
      {back && (
        <button type="button" className="back-button" onClick={goBack} aria-label="Back">
          <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
            <path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z" />
          </svg>
        </button>
      )}
      <h1>{title}</h1>
      {children}
    </header>
  )
}

export function Spinner({ small = false }) {
  return <span className={small ? 'spinner small' : 'spinner'} role="progressbar" aria-label="Loading" />
}

// A text box with its label above it. rows makes it a taller box for longer text.
// hideLabel keeps the label for screen readers only.
export function TextField({ label, hideLabel = false, rows, trailing, className = '', ...inputProps }) {
  const id = useId()
  const Input = rows ? 'textarea' : 'input'
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'screen-reader-only' : 'field-label'}>{label}</label>
      <div className="field-box">
        <Input id={id} rows={rows} autoComplete="off" {...inputProps} />
        {trailing && <div className="field-trailing">{trailing}</div>}
      </div>
    </div>
  )
}

// Asks before something that can't simply be undone. Leave out onConfirm for a message with one button.
export function ConfirmDialog({ title, children, confirmLabel = 'Remove', dismissLabel = 'Cancel', onConfirm, onDismiss }) {
  const dialog = useRef(null)
  const titleId = useId()
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault() // the Escape key: let the page close it
        onDismiss()
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onDismiss() // a tap outside
      }}
    >
      <div className="dialog-body">
        <h2 id={titleId}>{title}</h2>
        <div className="muted">{children}</div>
        <div className="dialog-buttons">
          <button type="button" className="text-button" onClick={onDismiss}>{dismissLabel}</button>
          {onConfirm && (
            <button type="button" className="text-button danger" onClick={onConfirm}>{confirmLabel}</button>
          )}
        </div>
      </div>
    </dialog>
  )
}
