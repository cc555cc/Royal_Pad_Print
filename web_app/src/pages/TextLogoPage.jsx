import { useEffect, useState } from 'react'
import LeaveGuard from '../components/LeaveGuard.jsx'
import PlateNumberFields from '../components/PlateNumberFields.jsx'
import { ConfirmDialog, Spinner, TextField, TopBar } from '../components/ui.jsx'
import { cleanPlateNumbers, sameSet, toUserMessage } from '../data/helpers.js'
import { getTextLogo, updateTextLogo } from '../data/logos.js'

// Edits a text imprint itself, so the change is for every customer who uses it
export default function TextLogoPage({ logoId }) {
  const [logo, setLogo] = useState(null) // as it is in the database; null until loaded
  const [text, setText] = useState('')
  const [name, setName] = useState('')
  const [plates, setPlates] = useState([])
  const [isSaving, setIsSaving] = useState(false)
  const [askConfirm, setAskConfirm] = useState(false) // the "Change for everyone?" window is open
  const [error, setError] = useState('')
  const [message, setMessage] = useState(null) // the "Changes saved" message at the bottom

  const edit = { text: text.trim(), name: name.trim(), plateNumbers: cleanPlateNumbers(plates) }
  const hasChanges =
    logo !== null &&
    (edit.text !== logo.text.trim() || edit.name !== (logo.name ?? '').trim() || !sameSet(edit.plateNumbers, logo.plateNumbers))

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const loaded = await getTextLogo(logoId)
        if (cancelled) return
        setLogo(loaded)
        setText(loaded.text)
        setName(loaded.name ?? '')
        setPlates(loaded.plateNumbers)
      } catch (err) {
        if (!cancelled) setError(toUserMessage(err))
      }
    }
    load()
    return () => { cancelled = true }
  }, [logoId])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), 4000)
    return () => clearTimeout(timer)
  }, [message])

  function handleSubmit(event) {
    event.preventDefault()
    if (!hasChanges || isSaving) return
    if (!edit.text) return setError("The imprint text can't be empty")
    if (edit.plateNumbers.length === 0 && logo.plateNumbers.length > 0) return setError('Enter at least one plate number')
    setError('')
    if (logo.customers.length > 0) setAskConfirm(true)
    else save()
  }

  async function save() {
    setAskConfirm(false)
    setIsSaving(true)
    try {
      await updateTextLogo(logo, edit)
      setLogo({ ...logo, ...edit })
      setMessage({ text: 'Changes saved' })
    } catch (err) {
      setError(toUserMessage(err))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <TopBar title="Edit text imprint" />
      <main className="page stack">
        {!logo && !error && <div className="center tall"><Spinner /></div>}
        {logo && (
          <form className="form-card" onSubmit={handleSubmit}>
            <TextField
              className="large-text" label="Imprint text" rows={3} value={text} disabled={isSaving}
              onChange={(event) => setText(event.target.value)}
            />
            <TextField
              label="Logo name (optional)" value={name} disabled={isSaving}
              onChange={(event) => setName(event.target.value)}
            />
            <PlateNumberFields plateNumbers={plates} onChange={setPlates} />
            <div className="form-actions">
              <button type="submit" className="button small-button save" disabled={!hasChanges || isSaving}>
                {isSaving ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {logo && (
          <section className="used-by">
            <h2>Used by ({logo.customers.length})</h2>
            {logo.customers.length === 0 && <p className="muted">No customers use this text.</p>}
            <ul className="muted">{logo.customers.map((customer) => <li key={customer}>{customer}</li>)}</ul>
          </section>
        )}
      </main>

      {askConfirm && (
        <ConfirmDialog
          title="Change for everyone?" confirmLabel="Save" onConfirm={save} onDismiss={() => setAskConfirm(false)}
        >
          <p>This changes “{logo.text}” for:</p>
          <ul>
            {logo.customers.slice(0, 5).map((customer) => <li key={customer}>{customer}</li>)}
            {logo.customers.length > 5 && <li>…and {logo.customers.length - 5} more</li>}
          </ul>
        </ConfirmDialog>
      )}
      <LeaveGuard hasChanges={hasChanges} isSaving={isSaving} />
      {message && <div className="snackbar" role="status">{message.text}</div>}
    </>
  )
}
