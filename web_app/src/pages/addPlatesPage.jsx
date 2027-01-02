import { useState } from 'react'
import LeaveGuard from '../components/LeaveGuard.jsx'
import PlateNumberFields from '../components/PlateNumberFields.jsx'
import TextImprintSearch from '../components/TextImprintSearch.jsx'
import { TextField, TopBar } from '../components/ui.jsx'
import { cleanPlateNumbers, platesLabel, toUserMessage } from '../data/helpers.js'
import { findExistingPlates, saveTextPlates } from '../data/logos.js'

const EMPTY_FORM = { text: '', name: '', plateNumbers: [''] }

export default function AddPlatePage(){
    const  [form ,setForm] = useState(EMPTY_FORM)
    const [isSaving, setIsSaving] = useState(false)
    const [status, setStatus] = useState(null)

    const change = (values) => setForm((current) => ({ ...current, ...values}))
    const existing = form.existingText
    const text = form.text.trim()
    const plateNumbers = cleanPlateNumbers(form.plateNumbers)
    const canSave = text !== ''&& plateNumbers.length > 0 && !isSaving
    const hasChanges = [form.text , form.name, ...form.plateNumbers].some((value) => value.trim())

    async function save(event){
        event.preventDefault()
        if(!canSave) return
        setIsSaving(true)
        setStatus(null)
        try {
            const existing = await findExistingPlates(plateNumbers)
            if (existing.length > 0) {
                setStatus({ text: `${platesLabel(existing)} already ${existing.length === 1 ? 'exists' : 'exist'}. Nothing was saved.`, isError: true })
                return
            }
            await saveTextPlates({ text, name: form.name.trim(), plateNumbers })
            setStatus({ text: `Saved "${text}" on ${plateNumbers.join(', ')}.` })
            setForm(EMPTY_FORM)
        } catch (error) {
            setStatus({ text: `Saving failed: ${toUserMessage(error)}`, isError: true })
        } finally {
            setIsSaving(false) // also runs after the return above
        }
    }

    return (
        <>
        <TopBar title="Add new plate" />
        <main className="page stack wide-gap">
            <form className="form-card" onSubmit={save}>
            <TextField
            label="Text to print" placeholder="e.g. Edmonton" value={form.text}
            onChange={(event) => change({ text: event.target.value })}
            />
            <TextField
            label="Imprint name (optional)" value={form.name}
            onChange={(event) => change({ name: event.target.value })}
            />
            <PlateNumberFields
            plateNumbers={form.plateNumbers} onChange={(numbers) => change({ plateNumbers: numbers })}
            />
            <button type="submit" className="button purple" disabled={!canSave}>
                {isSaving ? 'Saving…' : 'Save plate'}
            </button>
            </form>
            {status && <p className={status.isError ? 'error' : 'success'} role="status">{status.text}</p>}
        </main>
        <LeaveGuard hasChanges={hasChanges} isSaving={isSaving} />
        </>
    )
}