import { useEffect, useState } from 'react'
import { cleanPlateNumbers, sameSet, sameText } from '../data/helpers.js'
import { LogoPicture } from './LogoView.jsx'
import PhotoButtons from './PhotoButtons.jsx'
import PlateNumberFields from './PlateNumberFields.jsx'
import TextImprintSearch from './TextImprintSearch.jsx'
import { ConfirmDialog, TextField } from './ui.jsx'

// One logo in edit mode. Nothing is saved until Save is tapped.
export default function LogoEditor({ logo, imageUrl, isLoadingImage, isSaving, canSave, onSave, onRemove, onUnsavedChange }) {
  const [name, setName] = useState(logo.name ?? '')
  const [text, setText] = useState(logo.text ?? '')
  const [plates, setPlates] = useState(logo.plateNumbers)
  const [description, setDescription] = useState(logo.description ?? '')

  const [newImage, setNewImage] = useState(null)
  const [pictureRemoved, setPictureRemoved] = useState(false) // true after the ✕ is confirmed
  const [askRemovePicture, setAskRemovePicture] = useState(false)

  // Text imprints: changing the text switches this customer to another text logo
  const [existingText, setExistingText] = useState(null) // that logo, if it already exists
  const [newTextPlates, setNewTextPlates] = useState([''])

  const isText = logo.type === 'text'
  const textChanged = isText && !sameText(text.trim(), logo.text)
  const needsPicture = pictureRemoved && !newImage

  const hasChanges =
    name.trim() !== (logo.name ?? '').trim() ||
    (isText && text.trim() !== logo.text.trim()) ||
    !sameSet(cleanPlateNumbers(plates), logo.plateNumbers) ||
    description.trim() !== (logo.description ?? '').trim() ||
    pictureRemoved

  useEffect(() => onUnsavedChange(logo.id, hasChanges), [logo, hasChanges, onUnsavedChange])

  function save(event) {
    event.preventDefault()
    if (!canSave || needsPicture) return
    onSave({
      logoId: logo.id,
      name: name.trim(),
      text: isText ? text.trim() : null,
      image: newImage,
      plateNumbers: cleanPlateNumbers(textChanged ? [...(existingText?.plateNumbers ?? []), ...newTextPlates] : plates),
      description: description.trim(),
    })
  }

  return (
    <form className="stack" onSubmit={save}>
      <TextField
        label="Logo name" value={name}
        disabled={existingText !== null} // an existing text keeps its own name
        onChange={(event) => setName(event.target.value)}
      />

      {isText && (
        <TextImprintSearch
          text={text} existing={existingText} label="Imprint text" currentText={logo.text} rows={3}
          onChange={(newText, existing) => {
            setText(newText)
            setExistingText(existing?.id === logo.id ? null : existing) // picking its own text is no change
          }}
        />
      )}
      {!isText && needsPicture && <PhotoButtons onImage={setNewImage} />}
      {!isText && !needsPicture && (
        <LogoPicture url={newImage?.previewUrl ?? imageUrl} alt={logo.name || 'Logo'} isLoadingUrl={isLoadingImage}>
          <button
            type="button" className="remove-picture" aria-label="Remove picture" disabled={isSaving}
            onClick={() => setAskRemovePicture(true)}
          >
            ✕
          </button>
        </LogoPicture>
      )}

      {textChanged ? (
        // The old text's plates don't belong to the new text, so start with an empty box
        <PlateNumberFields
          plateNumbers={newTextPlates} onChange={setNewTextPlates}
          label={existingText?.plateNumbers.length ? 'Extra plate (optional)' : 'Plate number'}
        />
      ) : (
        <PlateNumberFields plateNumbers={plates} onChange={setPlates} />
      )}
      <TextField label="Description" rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />

      <div className="row">
        <button type="submit" className="button small-button save grow" disabled={!canSave || needsPicture}>
          {isSaving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className="button small-button remove grow" disabled={!canSave} onClick={onRemove}>
          Remove
        </button>
      </div>

      {askRemovePicture && (
        <ConfirmDialog
          title="Remove picture?"
          onConfirm={() => {
            setNewImage(null)
            setPictureRemoved(true)
            setAskRemovePicture(false)
          }}
          onDismiss={() => setAskRemovePicture(false)}
        >
          You can then take or choose a new one. Nothing changes until you save.
        </ConfirmDialog>
      )}
    </form>
  )
}
