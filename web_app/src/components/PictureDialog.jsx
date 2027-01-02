import { useEffect, useRef } from 'react'
import { LogoPicture } from './LogoView.jsx'

// A picture shown large. Tapping outside it, Close or the Escape key closes it.
export default function PictureDialog({ title, url, isLoadingUrl, onClose }) {
  const dialog = useRef(null)
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  return (
    <dialog
      ref={dialog} className="picture-dialog" aria-label={title}
      onCancel={(event) => {
        event.preventDefault() // the Escape key: let the page close it
        onClose()
      }}
      onClick={(event) => {
        if (event.target === dialog.current) onClose() // a tap outside
      }}
    >
      <div className="dialog-body">
        <LogoPicture url={url} alt={title} isLoadingUrl={isLoadingUrl} />
        <div className="row">
          <p className="grow muted">{title}</p>
          <button type="button" className="text-button" onClick={onClose}>Close</button>
        </div>
      </div>
    </dialog>
  )
}
