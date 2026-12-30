import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Spinner, TextField, TopBar } from '../components/ui.jsx'
import { searchCustomers } from '../data/customers.js'
import { toUserMessage } from '../data/helpers.js'

export default function SearchPage({ editMode = false }) {
  // Remembers the search for this visit, so it is still there on coming back from a customer
  const storageKey = `search:${useLocation().key}`
  const [query, setQuery] = useState(() => sessionStorage.getItem(storageKey) ?? '')
  const [attempt, setAttempt] = useState(0) // goes up with "Try again"
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState({ query: '', customers: [], error: '' }) // the last finished search
  const typed = query.trim()

  useEffect(() => {
    if (!typed) return
    let cancelled = false
    const timer = setTimeout(async () => { // wait until typing pauses
      setIsLoading(true)
      try {
        const customers = await searchCustomers(typed)
        if (!cancelled) setResult({ query: typed, customers, error: '' })
      } catch (error) {
        if (!cancelled) setResult({ query: typed, customers: [], error: toUserMessage(error) })
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
      setIsLoading(false)
    }
  }, [typed, attempt])

  function changeQuery(value) {
    setQuery(value)
    sessionStorage.setItem(storageKey, value)
  }

  const isUpToDate = typed !== '' && result.query === typed

  return (
    <>
      <TopBar title="Search" />
      <main className="page stack">
        <TextField
          label="Search by company name"
          value={query}
          autoFocus
          enterKeyHint="search"
          onChange={(event) => changeQuery(event.target.value)}
          trailing={
            <>
              {isLoading && <Spinner small />}
              {query && <button type="button" className="text-button" onClick={() => changeQuery('')}>Clear</button>}
            </>
          }
        />
        {isUpToDate && result.error && (
          <div role="alert">
            <p className="error">Search failed: {result.error}</p>
            <button type="button" className="text-button" disabled={isLoading} onClick={() => setAttempt(attempt + 1)}>
              Try again
            </button>
          </div>
        )}
        {isUpToDate && !result.error && result.customers.length === 0 && (
          <p className="muted" role="status">
            No customers found for “{typed}”. Check the spelling or type fewer letters.
          </p>
        )}
        {typed && result.customers.length > 0 && (
          <ul className="results">
            {result.customers.map((customer) => (
              <li key={customer.id}>
                <Link to={`${editMode ? '/edit' : ''}/customer/${customer.id}`}>{customer.name}</Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}
