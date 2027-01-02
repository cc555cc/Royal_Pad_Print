import { useRef, useState } from 'react'
import { prepareImage } from '../data/images.js'
import { Spinner } from './ui.jsx'
import CropDialog from './CropDialog.jsx'

// Take photo / Choose photo. Calls onImage with the picture, already shrunk and ready to upload.
export default function PhotoButtons({ onImage, onBusyChange }) {
  const camera = useRef(null)
  const picker = useRef(null)
  const [isPreparing, setIsPreparing] = useState(false)
  const [error, setError] = useState('')
  const [photo, setPhoto] = useState(null) // { file, url } while the crop window is open

  function handleFile(event){
    const file = event.target.files[0]
    event.target.value = ''
    if(!file){
      return
    }
    setError('')
    setPhoto({file, url:URL.createObjectURL(file)})
  }

  function closeCrop(){
    URL.revokeObjectURL(photo.url)
    setPhoto(null)
  }

  async function handleCrop(crop){
    const { file } = photo
    closeCrop()
    setIsPreparing(true)
    onBusyChange?.(true)
    try{
      onImage(await prepareImage(file, crop))
    } catch(err){
      setError(err.message)
    } finally {
      setIsPreparing(false)
      onBusyChange?.(false)
    }
  }

  return (
    <div className="stack">
      <div className="photo-buttons">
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
      {photo && (
        <CropDialog
          photoUrl={photo.url}
          onDone={handleCrop}
          onCancel={closeCrop}
          onError={() => {
            closeCrop()
            setError("Couldn't open that picture. Try another one.")
          }}
        />
      )}
    </div>
  )
}
