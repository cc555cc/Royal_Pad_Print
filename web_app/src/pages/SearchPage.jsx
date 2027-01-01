import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Spinner, TextField, TopBar } from '../components/ui.jsx'
import { searchCustomers } from '../data/customers.js'
import { searchTextLogos } from '../data/logos.js'
import { platesLabel, toUserMessage } from '../data/helpers.js'

export default function SearchPage({ editMode = false }) {
  // Remembers the search for this visit, so it is still there on coming back from a customer
  const storageKey = `search:${useLocation().key}`
  const [query, setQuery] = useState(() => sessionStorage.getItem(storageKey) ?? '')
  const [attempt, setAttempt] = useState(0) // goes up with "Try again"
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState({ query: '', type: 'customer', items: [], error: '' }) // the last finished search
  const typed = query.trim()
  const [searchType, setSearchType] = useState(() => sessionStorage.getItem(`${storageKey}:type`) ?? 'customer') // 'customer' or 'text'

  useEffect(() => {
    if (!typed) return
    let cancelled = false
    const timer = setTimeout(async () => { // wait until typing pauses
      setIsLoading(true)
      try {
        let items
        if (searchType === 'customer') {
          items = await searchCustomers(typed)
        } else {
          items = await searchTextLogos(typed)
        }
      if (!cancelled) setResult({ query: typed, type: searchType, items, error: ''})
      } catch (error) {
        if (!cancelled) setResult({ query: typed, type: searchType, items: [], error: toUserMessage(error) })
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
      setIsLoading(false)
    }
  }, [typed, attempt, searchType])

  function changeQuery(value) {
    setQuery(value)
    sessionStorage.setItem(storageKey, value)
  }

  function changeSearchType(type) {
    setSearchType(type)
    sessionStorage.setItem(`${storageKey}:type`, type)
  }

  const isUpToDate = typed !== '' && result.query === typed && result.type === searchType

  return (
    <>
      <TopBar title="Search" />
      <main className="page stack">
        <TextField
          label={searchType === 'text'? 'Search by imprint text' : 'Search by customer name'}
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
        {editMode && (
          <div className="row" role="group" aria-label="What to search">
            {[['customer', 'Customer'], ['text', 'Text logo']].map(([type, label]) => (
              <button
                key={type}
                type="button"
                className={`grow ${searchType === type ? 'button small-button purple' : 'outlined-button'}`}
                aria-pressed={searchType === type}
                onClick={() => changeSearchType(type)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {isUpToDate && result.error && (
                  <div role="alert">
                    <p className="error">Search failed: {result.error}</p>
                    <button type="button" className="text-button" disabled={isLoading} onClick={() => setAttempt(attempt + 1)}>
                      Try again
                    </button>
                  </div>
                )}
              {isUpToDate && !result.error && result.items.length === 0 && (
          <p className="muted" role="status">
            No {searchType === 'text' ? 'text logos' : 'customers'} found for “{typed}”. Check the spelling or type fewer letters.
          </p>
        )}
        {typed && result.type === searchType && result.items.length > 0 && (
          <ul className="results">
            {result.items.map((item) => (
              <li key={item.id}>
                {searchType === 'text' ? (
                  <Link to={`/edit/text/${item.id}`}>
                    <div>
                      {item.text}<br />
                      <small className="muted">{platesLabel(item.plateNumbers)}</small>
                    </div>
                  </Link>
                ) : (
                  <Link to={`${editMode ? '/edit' : ''}/customer/${item.id}`}>{item.name}</Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}
