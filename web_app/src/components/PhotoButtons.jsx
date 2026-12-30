import { useRef, useState } from 'react'
import { prepareImage } from '../data/images.js'
import { Spinner } from './ui.jsx'

// Take photo / Choose photo. Calls onImage with the picture, already shrunk and ready to upload.
export default function PhotoButtons({ onImage, onBusyChange }) {
  const camera = useRef(null)
  const picker = useRef(null)
  const [isPreparing, setIsPreparing] = useState(false)
  const [error, setError] = useState('')

  async function handleFile(event) {
    const file = event.target.files[0]
    event.target.value = '' // so the same picture can be chosen again
    if (!file) return
    setError('')
    setIsPreparing(true)
    onBusyChange?.(true)
    try {
      onImage(await prepareImage(file))
    } catch (err) {
      setError(err.message)
    } finally {
      setIsPreparing(false)
      onBusyChange?.(false)
    }
  }

  return (
    <div className="stack">
      <div className="row">
        <button type="button" className="outlined-button grow" disabled={isPreparing} onClick={() => camera.current.click()}>
          Take photo
        </button>
        <button type="button" className="outlined-button grow" disabled={isPreparing} onClick={() => picker.current.click()}>
          Choose photo
        </button>
      </div>
      {/* capture opens the camera on phones; computers show a normal file window */}
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={handleFile} data-testid="camera" />
      <input ref={picker} type="file" accept="image/*" hidden onChange={handleFile} data-testid="picker" />
      {isPreparing && <div className="center"><Spinner /></div>}
      {error && <p className="error">{error}</p>}
    </div>
  )
}
