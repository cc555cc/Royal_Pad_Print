import { useEffect, useEffectEvent, useState } from 'react'
import { platesLabel, sameText, toUserMessage } from '../data/helpers.js'
import { searchTextLogos } from '../data/logos.js'
import { Spinner, TextField } from './ui.jsx'

// The box for an imprint's text. Works like a search bar: suggests the texts that already exist.
//   existing     the text logo that will be used, or null when a new one will be created
//   currentText  the text the logo already has when it is being edited; it isn't searched for
//   onChange     called with (text, existing)
export default function TextImprintSearch({ text, existing, onChange, label = 'Text to print', currentText, rows }) {
  const [result, setResult] = useState({ query: '', found: [], error: '' }) // the last finished search
  const [searchingFor, setSearchingFor] = useState(null)
  const [picked, setPicked] = useState(null) // the text last tapped in the list

  const typed = text.trim()
  const needsSearch = typed !== '' && !(currentText && sameText(typed, currentText)) && picked !== text

  // Typing the whole text is the same as picking it from the list
  const applyExactMatch = useEffectEvent((match) => onChange(text, match))

  useEffect(() => {
    if (!needsSearch) return
    let cancelled = false
    const query = text.trim()
    const timer = setTimeout(async () => { // wait until typing pauses
      setSearchingFor(query)
      try {
        const found = await searchTextLogos(query)
        if (cancelled) return
        const match = found.find((logo) => sameText(logo.text, query))
        if (match) applyExactMatch(match)
        setResult({ query, found, error: '' })
      } catch (error) {
        if (!cancelled) {
          setResult({ query, found: [], error: `Couldn't search the existing texts: ${toUserMessage(error)}` })
        }
      } finally {
        if (!cancelled) setSearchingFor(null)
      }
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
      setSearchingFor(null)
    }
  }, [text, needsSearch])

  const suggestions = needsSearch ? result.found.filter((logo) => !sameText(logo.text, typed)).slice(0, 8) : []
  const isUpToDate = needsSearch && result.query === typed

  return (
    <div className="stack">
      <TextField
        label={label}
        placeholder="e.g. Edmonton"
        rows={rows}
        value={text}
        className={rows ? 'large-text' : ''}
        onChange={(event) => {
          setPicked(null)
          onChange(event.target.value, null)
        }}
        trailing={searchingFor !== null && <Spinner small />}
      />
      {existing ? (
        <p className="success">
          “{existing.text}” already exists and will be used. {platesLabel(existing.plateNumbers)}
        </p>
      ) : (
        isUpToDate && !result.error && <p className="muted">“{typed}” will be added as a new text.</p>
      )}
      {isUpToDate && result.error && <p className="error">{result.error}</p>}
      {suggestions.length > 0 && (
        <ul className="suggestions" aria-label="Existing texts">
          {suggestions.map((logo) => (
            <li key={logo.id}>
              <button
                type="button"
                onClick={() => {
                  setPicked(logo.text)
                  onChange(logo.text, logo)
                }}
              >
                <strong>{logo.text}</strong>
                <small className="muted">{platesLabel(logo.plateNumbers)}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
