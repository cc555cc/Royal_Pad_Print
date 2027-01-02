import { useEffect, useState } from 'react'
import { cleanPlateNumbers, sameSet, sameText } from '../data/helpers.js'
import PhotoButtons from './PhotoButtons.jsx'
import PhotoField from './PhotoField.jsx'
import PlateNumberFields from './PlateNumberFields.jsx'
import TextImprintSearch from './TextImprintSearch.jsx'
import { ConfirmDialog, TextField } from './ui.jsx'

// One logo in edit mode. Nothing is saved until Save is tapped.
export default function LogoEditor({ logo, imageUrl, sampleUrl, isLoadingImage, isSaving, canSave, onSave, onRemove, onUnsavedChange }) {
  const [name, setName] = useState(logo.name ?? '')
  const [text, setText] = useState(logo.text ?? '')
  const [plates, setPlates] = useState(logo.plateNumbers)
  const [description, setDescription] = useState(logo.description ?? '')

  const [newImage, setNewImage] = useState(null)
  const [newSample, setNewSample] = useState(null)
  const [pictureRemoved, setPictureRemoved] = useState(false) // true after the ✕ is confirmed
  const [askRemovePicture, setAskRemovePicture] = useState(false)

  // Text imprints: changing the text switches this customer to another text logo
  const [existingText, setExistingText] = useState(null) // that logo, if it already exists
  const [newTextPlates, setNewTextPlates] = useState([''])

  const isText = logo.type === 'text'
  const textChanged = isText && !sameText(text.trim(), logo.text)
  const needsPicture = pictureRemoved && !newImage
  const isNewLogo = textChanged || pictureRemoved // a new logo starts without a sample

  const hasChanges =
    name.trim() !== (logo.name ?? '').trim() ||
    (isText && text.trim() !== logo.text.trim()) ||
    !sameSet(cleanPlateNumbers(plates), logo.plateNumbers) ||
    description.trim() !== (logo.description ?? '').trim() ||
    pictureRemoved ||
    newSample !== null

  useEffect(() => onUnsavedChange(logo.id, hasChanges), [logo, hasChanges, onUnsavedChange])

  function save(event) {
    event.preventDefault()
    if (!canSave || needsPicture) return
    onSave({
      logoId: logo.id,
      name: name.trim(),
      text: isText ? text.trim() : null,
      image: newImage,
      sample: newSample,
      plateNumbers: cleanPlateNumbers(textChanged ? [...(existingText?.plateNumbers ?? []), ...newTextPlates] : plates),
      description: description.trim(),
    })
  }

  return (
    <form className="form-card" onSubmit={save}>
      {isText && (
        <TextImprintSearch
          text={text} existing={existingText} label="Imprint text" currentText={logo.text} rows={3}
          onChange={(newText, existing) => {
            setText(newText)
            setExistingText(existing?.id === logo.id ? null : existing) // picking its own text is no change
          }}
        />
      )}
      {!isText && (
        <PhotoField
          label="Logo picture" hasPicture={!needsPicture} emptyText="No picture"
          url={newImage?.previewUrl ?? imageUrl} alt={logo.name || 'Logo'} isLoadingUrl={isLoadingImage}
        >
          {needsPicture ? (
            <PhotoButtons onImage={setNewImage} />
          ) : (
            <button
              type="button" className="text-button danger align-start flush-left" disabled={isSaving}
              onClick={() => setAskRemovePicture(true)}
            >
              Remove picture
            </button>
          )}
        </PhotoField>
      )}

      <TextField
        label="Logo name" value={name}
        disabled={existingText !== null} // an existing text keeps its own name
        onChange={(event) => setName(event.target.value)}
      />

      {textChanged ? (
        // The old text's plates don't belong to the new text, so start with an empty box
        <PlateNumberFields
          plateNumbers={newTextPlates} onChange={setNewTextPlates}
          label={existingText?.plateNumbers.length ? 'Extra plates (optional)' : 'Plate numbers'}
        />
      ) : (
        <PlateNumberFields plateNumbers={plates} onChange={setPlates} />
      )}
      <TextField label="Description" rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />

      <PhotoField
        label="Sample photo (optional)" hasPicture={newSample !== null || (Boolean(logo.samplePath) && !isNewLogo)}
        emptyText="No sample yet" url={newSample?.previewUrl ?? sampleUrl} alt="Sample" isLoadingUrl={isLoadingImage}
      >
        <PhotoButtons onImage={setNewSample} />
      </PhotoField>

      <div className="form-actions">
        <button type="button" className="text-button danger" disabled={!canSave} onClick={onRemove}>Remove logo</button>
        <button type="submit" className="button small-button save" disabled={!canSave || needsPicture}>
          {isSaving ? 'Saving…' : 'Save'}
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
