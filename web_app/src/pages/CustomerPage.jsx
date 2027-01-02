import { useCallback, useEffect, useState } from 'react'
import LeaveGuard from '../components/LeaveGuard.jsx'
import LogoEditor from '../components/LogoEditor.jsx'
import LogoView from '../components/LogoView.jsx'
import { ConfirmDialog, Spinner, TextField, TopBar } from '../components/ui.jsx'
import { getCustomer, renameCustomer } from '../data/customers.js'
import { sameSet, sameText, toUserMessage } from '../data/helpers.js'
import {
  customersAffectedByPlates, getCustomerLogo, getCustomerLogos, getImageUrls,
  otherCustomersUsing, removeCustomerLogo, switchCustomerLogo, updateLogo, getSampleUrls, saveSample
} from '../data/logos.js'
import { Link } from 'react-router'

export default function CustomerPage({ customerId, editMode = false }) {
  const [customerName, setCustomerName] = useState('')
  const [nameInput, setNameInput] = useState('')
  const [logos, setLogos] = useState([])
  const [imageUrls, setImageUrls] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState(null) // the "Changes saved" message at the bottom
  const [sampleUrls, setSampleUrls] = useState({})

  const [isSavingName, setIsSavingName] = useState(false)
  const [savingLogoId, setSavingLogoId] = useState(null) // the logo being saved or removed right now
  const [unsavedLogoIds, setUnsavedLogoIds] = useState([])
  const [logoToRemove, setLogoToRemove] = useState(null) // not null = the "Remove logo?" window is open
  const [sharedWarning, setSharedWarning] = useState(null) // { edit, others }: an edit waiting for a yes

  const nameChanged = editMode && nameInput.trim() !== customerName
  const hasChanges = nameChanged || logos.some((logo) => unsavedLogoIds.includes(logo.id))
  const isSaving = isSavingName || savingLogoId !== null

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const [customer, customerLogos] = await Promise.all([getCustomer(customerId), getCustomerLogos(customerId)])
        if (cancelled) return
        setCustomerName(customer.name)
        setNameInput(customer.name)
        setLogos(customerLogos)
        const [urls, samples] = await Promise.all([getImageUrls(customerLogos), getSampleUrls(customerLogos)])
        if (cancelled) return
        setImageUrls(urls)
        setSampleUrls(samples)
      } catch (err) {
        if (!cancelled) setError(toUserMessage(err))
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [customerId])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), 4000)
    return () => clearTimeout(timer)
  }, [message])

  const handleUnsavedChange = useCallback((logoId, isUnsaved) => {
    setUnsavedLogoIds((ids) => {
      const others = ids.filter((id) => id !== logoId)
      return isUnsaved ? [...others, logoId] : others
    })
  }, [])

  function showError(text) {
    setError(text)
    window.scrollTo({ top: 0, behavior: 'smooth' }) // errors are shown at the top
  }

  async function saveName(event) {
    event.preventDefault()
    const name = nameInput.trim()
    if (!name || !nameChanged || isSavingName) return
    setError('')
    setIsSavingName(true)
    try {
      await renameCustomer(customerId, name)
      setCustomerName(name)
      setMessage({ text: 'Customer name saved' })
    } catch (err) {
      showError(toUserMessage(err))
    } finally {
      setIsSavingName(false)
    }
  }

  async function removeLogo(logo) {
    setLogoToRemove(null)
    setError('')
    setSavingLogoId(logo.id)
    try {
      await removeCustomerLogo(customerId, logo.id)
      setLogos((current) => current.filter((item) => item.id !== logo.id))
      setMessage({ text: 'Logo removed' })
    } catch (err) {
      showError(toUserMessage(err))
    } finally {
      setSavingLogoId(null)
    }
  }

  // edit: { logoId, name, text, image, plateNumbers, description }. image is null to keep the current picture.
  async function saveLogo(edit, sharedChangeConfirmed = false) {
    const logo = logos.find((item) => item.id === edit.logoId)
    if (!logo || savingLogoId !== null) return
    const isText = logo.type === 'text'
    // A different text means a different logo. (Upper/lower case doesn't count, like the database's rule.)
    const isNewText = isText && !sameText(edit.text, logo.text)

    if (isText && !edit.text) return showError("The imprint text can't be empty")
    if (edit.plateNumbers.length === 0 && (isNewText || logo.plateNumbers.length > 0)) {
      return showError(isNewText ? `Enter at least one plate number for "${edit.text}"` : 'Enter at least one plate number')
    }

    setError('')
    setSavingLogoId(logo.id)
    try {
      // A text's name, spelling and plates are the same for every customer who uses it
      if (isText && !sharedChangeConfirmed) {
        let others = []
        if (isNewText) {
          others = await customersAffectedByPlates(customerId, edit.text, edit.plateNumbers)
        } else if (
          edit.name !== (logo.name ?? '') || edit.text !== logo.text || !sameSet(edit.plateNumbers, logo.plateNumbers)
        ) {
          others = await otherCustomersUsing(logo.id, customerId)
        }
        if (others.length > 0) {
          setSharedWarning({ edit, others })
          return
        }
      }

      // A new picture is a new logo too, so the old picture is kept as a backup
      let savedId = logo.id
      if (isNewText || edit.image) savedId = await switchLogo(logo, edit)
      else await updateInPlace(logo, edit)
      if (edit.sample) await addSample(savedId, edit.sample)
      setMessage({ text: 'Changes saved' })
    } catch (err) {
      showError(toUserMessage(err))
    } finally {
      setSavingLogoId(null)
    }
  }

  async function addSample(logoId, sample) {
    const samplePath = await saveSample(customerId, logoId, sample)
    setSampleUrls((urls) => ({ ...urls, [logoId]: sample.previewUrl }))
    setLogos((current) => current.map((item) => (item.id === logoId ? { ...item, samplePath } : item)))
  }

  async function updateInPlace(logo, edit) {
    await updateLogo(customerId, logo, edit)
    const saved = {
      ...logo,
      name: edit.name || null,
      text: logo.type === 'text' ? edit.text : logo.text,
      plateNumbers: edit.plateNumbers,
      description: edit.description || null,
    }
    setLogos((current) => current.map((item) => (item.id === logo.id ? saved : item)))
  }

  async function switchLogo(logo, edit) {
    const newId = await switchCustomerLogo(customerId, logo.id, { ...edit, type: logo.type })
    // It's already saved, so a failure to read it back is not a failed save
    let newLogo
    try {
      newLogo = await getCustomerLogo(customerId, newId)
    } catch {
      newLogo = {
        ...logo, id: newId, name: edit.name || null, text: edit.text,
        plateNumbers: edit.plateNumbers, description: edit.description || null, samplePath: null
      }
    }
    if (edit.image) setImageUrls((urls) => ({ ...urls, [newId]: edit.image.previewUrl }))
    // Put it where the old one was; if the customer already had it, don't show it twice
    setLogos((current) =>
      current.filter((item) => item.id !== newId || item.id === logo.id).map((item) => (item.id === logo.id ? newLogo : item)),
    )
    return newId
  }

  return (
    <>
      <TopBar title={customerName} />
      <main className="page stack">
        {error && <p className="error" role="alert">{error}</p>}
        {isLoading && logos.length === 0 && <div className="center tall"><Spinner /></div>}

        {editMode && customerName && (
          <form className="name-form" onSubmit={saveName}>
            <TextField
              className="grow" label="Customer name" value={nameInput}
              onChange={(event) => setNameInput(event.target.value)}
            />
            <button type="submit" className="button small-button save" disabled={!nameChanged || !nameInput.trim() || isSavingName}>
              {isSavingName ? 'Saving…' : 'Save'}
            </button>
          </form>
        )}
        {!isLoading && !error && logos.length === 0 && <p className="muted">This customer has no logos yet.</p>}

        <ul className={editMode ? 'stack wide-gap' : 'logos'}>
          {logos.map((logo) => (
            <li key={logo.id}>
              {editMode ? (
                <LogoEditor
                  logo={logo} imageUrl={imageUrls[logo.id]} isLoadingImage={isLoading}
                  isSaving={savingLogoId === logo.id} canSave={savingLogoId === null}
                  onSave={saveLogo} onRemove={() => setLogoToRemove(logo)} onUnsavedChange={handleUnsavedChange} key={logo.samplePath} 
                  sampleUrl={sampleUrls[logo.id]}
                />
              ) : (
                <LogoView
                  logo={logo} imageUrl={imageUrls[logo.id]} sampleUrl={sampleUrls[logo.id]} isLoadingImage={isLoading}
                />
              )}
            </li>
          ))}
        </ul>
      </main>
      
      {/* edit button navigate to edit page & add button navigate to add page*/}
      {!editMode && customerName && (
        <nav className="floating-buttons">
          <Link to="/add" state={{ customerName }} className="round-button purple" aria-label="Add logo">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden="true">
              <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z" />
            </svg>
          </Link>
          <Link to={`/edit/customer/${customerId}`} className="round-button blue" aria-label="Edit customer">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden="true">
              <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
            </svg>
          </Link>
        </nav>
      )}

      {logoToRemove && (
        <ConfirmDialog title="Remove logo?" onConfirm={() => removeLogo(logoToRemove)} onDismiss={() => setLogoToRemove(null)}>
          Remove {logoToRemove.name || logoToRemove.text ? `“${logoToRemove.name || logoToRemove.text}”` : 'this logo'} from {customerName}?
        </ConfirmDialog>
      )}

      {sharedWarning && (
        <ConfirmDialog
          title="Change shared text?" confirmLabel="Save for everyone"
          onConfirm={() => {
            setSharedWarning(null)
            saveLogo(sharedWarning.edit, true)
          }}
          onDismiss={() => setSharedWarning(null)}
        >
          <p>“{sharedWarning.edit.text}” is also used by:</p>
          <ul>
            {sharedWarning.others.slice(0, 5).map((name) => <li key={name}>{name}</li>)}
            {sharedWarning.others.length > 5 && <li>…and {sharedWarning.others.length - 5} more</li>}
          </ul>
          <p>Its name and plate numbers will change for them too. The description is only for {customerName}.</p>
        </ConfirmDialog>
      )}

      {editMode && <LeaveGuard hasChanges={hasChanges} isSaving={isSaving} />}
      {message && <div className="snackbar" role="status">{message.text}</div>}
    </>
  )
}
