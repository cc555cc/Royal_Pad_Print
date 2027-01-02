import { useEffect, useState, useRef } from "react"
import { ReactCrop } from "react-image-crop"
import 'react-image-crop/dist/ReactCrop.css'

const WHOLE_PHOTO = { unit: '%', x: 0, y: 0, width: 100, height: 100 }

//allow user to drag a box around the canvas. onDone get the box dimension in % of the photo.
export default function CropDialog({photoUrl, onDone, onCancel, onError}){
    const dialog = useRef(null)
    const [crop, setCrop] = useState(WHOLE_PHOTO)

    useEffect(() => {
        const element = dialog.current
        element.showModal()
        return () => element.close()
    }, [])

    return(
        <dialog
        ref={dialog}
        className="crop-dialog"
        aria-label="Crop photo"
        onCancel={(event) => {
            if (event.target !== dialog.current) return
            event.preventDefault() // the Escape key: let the page close it
            onCancel()
        }}
        >
            <div className="dialog-body">
                <h2>Crop photo</h2>
                <p className="muted">Drag the corners so only the logo is inside the box.</p>
                <div className="crop-area">
                <ReactCrop crop={crop} onChange={(_, percentCrop) => setCrop(percentCrop)} keepSelection minWidth={20} minHeight={20}>
                    <img src={photoUrl} alt="Photo to crop" onError={onError} />
                </ReactCrop>
                </div>
                <div className="dialog-buttons">
                <button type="button" className="text-button" onClick={onCancel}>Cancel</button>
                <button type="button" className="text-button" onClick={() => onDone(crop)}>Use photo</button>
                </div>
            </div>
        </dialog>
    )

}