import { useRef, useState } from 'react'
import { saveCustomer } from '../saveCustomer.js'
import { searchTextLogos } from '../searchTextLogos.js'
import { toGrayscale } from '../toGrayScale.js'

function platesLabel(plateNumbers) {
  if (plateNumbers.length === 0) return 'No plate yet'
  return (plateNumbers.length === 1 ? 'Plate ' : 'Plates ') + plateNumbers.join(', ')
}

// The "Text to print" box. Works like a search bar: suggests the texts that already exist.
// `existing` is the text logo that will be used, or null when a new one will be created.
function TextImprintSearch({ text, existing, onChange }) {
  const [suggestions, setSuggestions] = useState([]);
  const [searchedText, setSearchedText] = useState('');   // what the last finished search was for
  const [error, setError] = useState(null);
  const timer = useRef(null);
  const latestSearch = useRef(0);    // so a slow, older search can't replace a newer one

  function handleType(value) {
    onChange(value, null);
    setError(null);
    clearTimeout(timer.current);
    const searchNumber = ++latestSearch.current;
    const typed = value.trim();
    if (typed === '') {
      setSuggestions([]);
      return;
    }
    timer.current = setTimeout(async () => {     // wait until typing pauses
      try {
        const found = await searchTextLogos(typed);
        if (searchNumber !== latestSearch.current) return;
        // typing the whole text is the same as picking it from the list
        const same = found.find((logo) => logo.text.toLowerCase() === typed.toLowerCase());
        if (same) onChange(value, same);
        setSuggestions(found.filter((logo) => logo !== same).slice(0, 8));
        setSearchedText(typed);
      } catch (err) {
        if (searchNumber !== latestSearch.current) return;
        setSuggestions([]);
        setError(`Couldn't search the existing texts: ${err.message}`);
      }
    }, 300);
  }

  function choose(logo) {
    clearTimeout(timer.current);
    latestSearch.current++;
    setSuggestions([]);
    onChange(logo.text, logo);
  }

  return (
    <>
      <label htmlFor="imprint-text">Text to print:</label>
      <input
        type="text"
        id="imprint-text"
        value={text}
        onChange={(e) => handleType(e.target.value)}
        placeholder="e.g. Edmonton"
        autoComplete="off"
        required
        className="border rounded p-2"
      />

      {existing && (
        <p className="text-sm text-green-700">
          &quot;{existing.text}&quot; already exists and will be used. {platesLabel(existing.plateNumbers)}
        </p>
      )}
      {!existing && text.trim() !== '' && searchedText === text.trim() && (
        <p className="text-sm text-gray-600">&quot;{text.trim()}&quot; will be added as a new text.</p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {suggestions.length > 0 && (
        <ul aria-label="Existing texts" className="border rounded divide-y">
          {suggestions.map((logo) => (
            <li key={logo.id}>
              <button
                type="button"
                onClick={() => choose(logo)}
                className="w-full text-left p-2 hover:bg-gray-100 cursor-pointer">
                <span className="font-bold">{logo.text}</span>
                <span className="block text-sm text-gray-600">{platesLabel(logo.plateNumbers)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

// One box per plate, with a button to add another
function PlateNumberInputs({ plateNumbers, onChange, optional }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2">{optional ? 'Extra Plate Numbers (optional):' : 'Plate Numbers:'}</legend>
      {plateNumbers.map((number, index) => (
        <div key={index} className="flex gap-2">
          <input
            type="text"
            aria-label={`Plate number ${index + 1}`}
            value={number}
            onChange={(e) => onChange(plateNumbers.map((old, i) => (i === index ? e.target.value : old)))}
            placeholder="e.g. ABC123"
            className="border rounded p-2 flex-1"
          />
          {plateNumbers.length > 1 && (
            <button
              type="button"
              onClick={() => onChange(plateNumbers.filter((_, i) => i !== index))}
              className="text-red-600 px-2 cursor-pointer">
              Remove
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...plateNumbers, ''])}
        disabled={plateNumbers.at(-1).trim() === ''}
        className="self-start text-blue-600 cursor-pointer disabled:text-gray-400 disabled:cursor-not-allowed">
        + Add another plate
      </button>
    </fieldset>
  )
}

// Right side: form for adding one logo/text imprint to the list
function ImprintForm({ onAdd }) {
  // which kind of imprint is being added: 'picture' (logo) or 'text'
  const [imprintType, setImprintType] = useState('picture');
  const [text, setText] = useState('');
  const [existingText, setExistingText] = useState(null);     // the text logo to reuse, if it already exists
  const [plateNumbers, setPlateNumbers] = useState(['']);     // one item per box
  const [error, setError] = useState(null);

  const existing = imprintType === 'text' ? existingText : null;

  async function handleSubmit(event) {
    event.preventDefault();          // stop the browser reloading the page
    const form = event.target;
    const data = new FormData(form);
    let image = data.get('imprint-image');

    // the typed plates, plus the ones an existing text is already on: no blanks, no repeats
    const allPlates = [...(existing?.plateNumbers ?? []), ...plateNumbers.map((n) => n.trim())];
    const plates = [...new Set(allPlates.filter((n) => n !== ''))];
    if (plates.length === 0) {
      setError('Enter at least one plate number.');
      return;
    }
    if (imprintType === 'text' && text.trim() === '') {
      setError('Enter the text to print.');
      return;
    }
    if (imprintType === 'picture') {
      try{
        image = await toGrayscale(image);
      }catch{
        setError('Failed to convert the image to grayscale. Please try a different image.');
        return;
      }
    }

    onAdd({
      id: crypto.randomUUID(),
      // an existing text keeps its own name (its box is disabled)
      name: existing ? existing.name ?? '' : data.get('imprint-name').trim(),
      type: imprintType,
      image: imprintType === 'picture' ? image : null,
      imageUrl: imprintType === 'picture' ? URL.createObjectURL(image) : null,
      text: imprintType === 'text' ? text.trim() : null,
      plateNumbers: plates,
      description: data.get('imprint-description').trim(),
    });

    form.reset();                    // clear the form for the next imprint
    setImprintType('picture');
    setText('');
    setExistingText(null);
    setPlateNumbers(['']);
    setError(null);
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-4 border rounded p-4">
        <legend className="font-bold px-1">New Imprint</legend>

        <label htmlFor="imprint-name">Imprint Name:</label>
        <input
          type="text"
          id="imprint-name"
          name="imprint-name"
          disabled={existing !== null}
          className="border rounded p-2 disabled:bg-gray-100 disabled:text-gray-400"
        />

        <div className="flex gap-6">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="imprint-type"
              value="picture"
              checked={imprintType === 'picture'}
              onChange={(e) => setImprintType(e.target.value)}
            />
            Logo
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="imprint-type"
              value="text"
              checked={imprintType === 'text'}
              onChange={(e) => setImprintType(e.target.value)}
            />
            Text
          </label>
        </div>

        {/* show an image picker for logos, a search box for texts */}
        {imprintType === 'picture' ? (
          <>
            <label htmlFor="imprint-image">Logo image:</label>
            <input
              type="file"
              id="imprint-image"
              name="imprint-image"
              accept="image/*"
              required
              className="border rounded p-2"
            />
          </>
        ) : (
          <TextImprintSearch
            text={text}
            existing={existing}
            onChange={(newText, logo) => {
              setText(newText);
              setExistingText(logo);
            }}
          />
        )}

        <PlateNumberInputs
          plateNumbers={plateNumbers}
          onChange={setPlateNumbers}
          optional={existing !== null && existing.plateNumbers.length > 0}
        />

        <label htmlFor="imprint-description">Description (optional):</label>
        <textarea
          id="imprint-description"
          name="imprint-description"
          rows={3}
          placeholder="e.g. ink colour, size, anything to remember"
          className="border rounded p-2 resize-y"
        />
      </fieldset>

      {error && <p className="text-red-600">{error}</p>}

      <button
        type="submit"
        className="bg-green-500 hover:bg-green-700 text-black font-bold py-2 px-4 rounded">
        Add Imprint
      </button>
    </form>
  )
}

// One added imprint: preview, name, plate, description and a delete button
function ImprintContainer({ imprint, onDelete }) {
  return (
    <div className="flex gap-4 items-start border rounded p-3">
      {imprint.type === 'picture' ? (
        <img
          src={imprint.imageUrl}
          alt={imprint.name || 'Logo'}
          className="w-20 h-20 object-contain border rounded bg-white"
        />
      ) : (
        <div className="w-20 h-20 flex items-center justify-center border rounded text-center text-sm font-bold p-1 break-words">
          {imprint.text}
        </div>
      )}

      <div className="flex-1 flex flex-col gap-1">
        <p className="font-bold">{imprint.name || '(no name)'}</p>
        <p className="text-sm text-gray-600">
          {imprint.type === 'picture' ? 'Logo' : 'Text'} · {platesLabel(imprint.plateNumbers)}
        </p>
        {imprint.description && <p className="text-sm">{imprint.description}</p>}
      </div>

      <button
        type="button"
        onClick={() => onDelete(imprint.id)}
        className="bg-red-500 hover:bg-red-700 text-white text-sm font-bold py-1 px-3 rounded">
        Delete
      </button>
    </div>
  )
}

// Left side: customer name and the imprints added so far
function CustomerPanel({ customerName, onNameChange, imprints, onDelete }) {
  return (
    <div className="flex flex-col gap-4">
      <label htmlFor="customer-name" className="font-bold">
        Customer Name:
      </label>
      <input
        type="text"
        id="customer-name"
        value={customerName}
        onChange={(e) => onNameChange(e.target.value)}
        className="border rounded p-2"
      />

      <h3 className="font-bold">Added Imprints ({imprints.length})</h3>
      {imprints.length === 0 ? (
        <p className="text-gray-500 border border-dashed rounded p-4 text-center">
          No imprints yet. Use the form to add logos or texts.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {imprints.map((imprint) => (
            <ImprintContainer key={imprint.id} imprint={imprint} onDelete={onDelete} />
          ))}
        </div>
      )}
    </div>
  )
}

export default function UploaderSection() {
  const [customerName, setCustomerName] = useState('');
  const [imprints, setImprints] = useState([]);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);

  async function handleAddCustomer() {
    setSaving(true);
    setStatus(null);
    try {
        const { existed } = await saveCustomer(customerName, imprints);
        setStatus({
          type: 'success',
          text: existed
            ? `Added ${imprints.length} imprint(s) to existing customer "${customerName.trim()}".`
            : `Saved new customer "${customerName.trim()}" with ${imprints.length} imprint(s).`,
        });

        //clear everything for nedxt customer
        imprints.forEach((imprint) => imprint.imageUrl && URL.revokeObjectURL(imprint.imageUrl));
        setCustomerName('');
        setImprints([]);
    }catch (err){
        setStatus({type: 'error', text: `Saving "${customerName.trim()}" failed: ${err.message}`});
    } finally {
        setSaving(false);
    }
  }

  function addImprint(imprint) {
    setImprints((current) => [...current, imprint]);
  }

  function deleteImprint(id) {
    setImprints((current) => {
      const removed = current.find((imprint) => imprint.id === id);
      if (removed?.imageUrl) URL.revokeObjectURL(removed.imageUrl);   // free the preview
      return current.filter((imprint) => imprint.id !== id);
    });
  }

  const canAddCustomer = customerName.trim() !== '' && imprints.length > 0;

  return (
    <section className="px-8 py-4 flex flex-col gap-8 max-w-[1600px] mx-auto">
      {/* two sides: stacked on small screens, side by side on medium and up */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-x-16 lg:gap-x-24">
        <CustomerPanel
          customerName={customerName}
          onNameChange={setCustomerName}
          imprints={imprints}
          onDelete={deleteImprint}
        />
        <ImprintForm onAdd={addImprint} />
      </div>

      <div className="flex flex-col items-center gap-3">
        <button
            type="button"
            onClick={handleAddCustomer}
            disabled={!canAddCustomer || saving}
            className="bg-blue-600 hover:bg-blue-800 text-white text-xl font-bold py-4 px-12 rounded-lg disabled:bg-gray-400 disabled:cursor-not-allowed">
            {saving ? 'Saving…' : 'Add New Customer'}
        </button>
        {status && (
            <p className={status.type === 'error' ? 'text-red-600' : 'text-green-700'}>
            {status.text}
            </p>
        )}
       </div>
    </section>
  )
}
