import { useState } from 'react'
import LeaveGuard from '../components/LeaveGuard.jsx'
import PhotoButtons from '../components/PhotoButtons.jsx'
import PhotoField from '../components/PhotoField.jsx'
import PlateNumberFields from '../components/PlateNumberFields.jsx'
import TextImprintSearch from '../components/TextImprintSearch.jsx'
import { TextField, TopBar } from '../components/ui.jsx'
import { cleanPlateNumbers, platesLabel, toUserMessage } from '../data/helpers.js'
import { saveCustomer } from '../data/logos.js'
import { useLocation } from 'react-router'

const EMPTY_FORM = { name: '', type: 'picture', image: null, text: '', existingText: null, plateNumbers: [''], description: '', sample: null }

export default function AddLogoPage() {
  const startName = useLocation().state?.customerName ?? '' // empty when opened from the home page
  const [customerName, setCustomerName] = useState(startName)
  const [imprints, setImprints] = useState([]) // added, but not saved yet
  const [form, setForm] = useState(EMPTY_FORM)
  const [isPreparingImage, setIsPreparingImage] = useState(false)
  const [isPreparingSample, setIsPreparingSample] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [status, setStatus] = useState(null) // { text, isError }

  const change = (values) => setForm((current) => ({ ...current, ...values }))
  const isPicture = form.type === 'picture'
  const existing = isPicture ? null : form.existingText // the text logo that will be used, if there is one

  // The typed plates, plus the ones an existing text is already on
  const plateNumbers = cleanPlateNumbers([...(existing?.plateNumbers ?? []), ...form.plateNumbers])
  const canAddImprint =
    plateNumbers.length > 0 && !isPreparingImage && !isPreparingSample && !isSaving && (isPicture ? form.image !== null : form.text.trim() !== '')
  const canSave = customerName.trim() !== '' && imprints.length > 0 && !isSaving

  const formStarted =
    form.image !== null || form.sample !== null || [form.name, form.text, form.description, ...form.plateNumbers].some((value) => value.trim())
  const hasChanges = customerName.trim() !== startName || imprints.length > 0 || formStarted

  function addImprint() {
    if (!canAddImprint) return
    setImprints([
      ...imprints,
      {
        key: crypto.randomUUID(),
        // An existing text keeps its own name; the description belongs to this customer
        name: existing ? (existing.name ?? '') : form.name.trim(),
        type: form.type,
        image: isPicture ? form.image : null,
        text: isPicture ? null : form.text.trim(),
        plateNumbers,
        description: form.description.trim(),
        sample: form.sample,
      },
    ])
    setForm(EMPTY_FORM)
    setStatus(null)
  }

  const deleteImprint = (key) => setImprints((current) => current.filter((imprint) => imprint.key !== key))

  async function save() {
    if (!canSave) return
    const name = customerName.trim()
    const count = imprints.length
    setIsSaving(true)
    setStatus(null)
    try {
      const existed = await saveCustomer(name, imprints, (saved) => deleteImprint(saved.key))
      setStatus({
        text: existed
          ? `Added ${count} imprint(s) to existing customer "${name}".`
          : `Saved new customer "${name}" with ${count} imprint(s).`,
      })
      setCustomerName(startName) // ready for the next customer
    } catch (error) {
      setStatus({ text: `Saving "${name}" failed: ${toUserMessage(error)}`, isError: true })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <TopBar title="Add new imprints" />
      <main className="page stack wide-gap">
        <TextField
          label="Customer name" value={customerName} disabled={isSaving}
          onChange={(event) => setCustomerName(event.target.value)}
        />

        <section className="form-card">
          <h2>New imprint</h2>
          <div className="segments" role="radiogroup" aria-label="Kind of imprint">
            {[['picture', 'Logo'], ['text', 'Text']].map(([type, label]) => (
              <label key={type}>
                <input type="radio" name="imprint-type" checked={form.type === type} onChange={() => change({ type })} />
                {label}
              </label>
            ))}
          </div>

          {isPicture ? (
            <PhotoField
              label="Logo picture" hasPicture={form.image !== null} emptyText="No picture yet"
              url={form.image?.previewUrl} alt="Chosen logo"
            >
              <PhotoButtons onImage={(image) => change({ image })} onBusyChange={setIsPreparingImage} />
            </PhotoField>
          ) : (
            <TextImprintSearch
              text={form.text} existing={form.existingText}
              onChange={(text, existingText) => change({ text, existingText })}
            />
          )}

          <TextField
            label="Imprint name (optional)" value={form.name}
            disabled={existing !== null} // an existing text keeps its own name
            onChange={(event) => change({ name: event.target.value })}
          />
          <PlateNumberFields
            plateNumbers={form.plateNumbers} onChange={(numbers) => change({ plateNumbers: numbers })}
            label={existing?.plateNumbers.length ? 'Extra plates (optional)' : 'Plate numbers'}
          />
          <TextField
            label="Description (optional)" rows={3} value={form.description}
            placeholder="e.g. ink colour, size, anything to remember"
            onChange={(event) => change({ description: event.target.value })}
          />
          <PhotoField
            label="Sample photo (optional)" hasPicture={form.sample !== null} emptyText="No sample yet"
            url={form.sample?.previewUrl} alt="Sample"
          >
            <PhotoButtons onImage={(sample) => change({ sample })} onBusyChange={setIsPreparingSample} />
          </PhotoField>
          <button type="button" className="button purple" disabled={!canAddImprint} onClick={addImprint}>Add imprint</button>
        </section>

        <h2>Added imprints ({imprints.length})</h2>
        {imprints.length === 0 && <p className="muted">None yet. Fill in the form above and tap “Add imprint”.</p>}
        {imprints.map((imprint) => (
          <ImprintRow key={imprint.key} imprint={imprint} disabled={isSaving} onDelete={() => deleteImprint(imprint.key)} />
        ))}

        <button type="button" className="button blue" disabled={!canSave} onClick={save}>
          {isSaving ? 'Saving…' : 'Save customer'}
        </button>
        {status && <p className={status.isError ? 'error' : 'success'} role="status">{status.text}</p>}
      </main>
      <LeaveGuard hasChanges={hasChanges} isSaving={isSaving} />
    </>
  )
}

// One added imprint: small preview, name, type and plate, description, and Delete
function ImprintRow({ imprint, disabled, onDelete }) {
  const isPicture = imprint.type === 'picture'
  return (
    <article className="imprint-row">
      {isPicture ? (
        <img src={imprint.image.previewUrl} alt={imprint.name || 'Logo'} className="thumbnail" />
      ) : (
        <div className="thumbnail text-thumbnail">{imprint.text}</div>
      )}
      <div className="grow">
        <strong>{imprint.name || '(no name)'}</strong>
        <small className="muted">{isPicture ? 'Logo' : 'Text'} · {platesLabel(imprint.plateNumbers)}</small>
        {imprint.description && <small className="keep-lines">{imprint.description}</small>}
        {imprint.sample && <small className="muted">Sample photo added</small>}
      </div>
      <button type="button" className="text-button danger" disabled={disabled} onClick={onDelete}>Delete</button>
    </article>
  )
}
