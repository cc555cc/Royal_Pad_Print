import { useState } from 'react'
import { saveCustomer } from '../saveCustomer.js'

// Right side: form for adding one logo/text imprint to the list
function ImprintForm({ onAdd }) {
  // which kind of imprint is being added: 'picture' (logo) or 'text'
  const [imprintType, setImprintType] = useState('picture');

  function handleSubmit(event) {
    event.preventDefault();          // stop the browser reloading the page
    const form = event.target;
    const data = new FormData(form);
    const image = data.get('imprint-image');

    onAdd({
      id: crypto.randomUUID(),
      name: data.get('imprint-name').trim(),
      type: imprintType,
      image: imprintType === 'picture' ? image : null,
      imageUrl: imprintType === 'picture' ? URL.createObjectURL(image) : null,
      text: imprintType === 'text' ? data.get('imprint-text').trim() : null,
      plateNumber: data.get('plate-number').trim(),
      description: data.get('imprint-description').trim(),
    });

    form.reset();                    // clear the form for the next imprint
    setImprintType('picture');
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-4 border rounded p-4">
        <legend className="font-bold px-1">New Imprint</legend>

        <label htmlFor="imprint-name">Imprint Name:</label>
        <input type="text" id="imprint-name" name="imprint-name" className="border rounded p-2" />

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

        {/* show an image picker for logos, a text box for texts */}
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
          <>
            <label htmlFor="imprint-text">Text to print:</label>
            <input
              type="text"
              id="imprint-text"
              name="imprint-text"
              placeholder="e.g. Edmonton"
              required
              className="border rounded p-2"
            />
          </>
        )}

        <label htmlFor="plate-number">Plate Number:</label>
        <input
          type="text"
          id="plate-number"
          name="plate-number"
          placeholder="e.g. ABC123"
          required
          className="border rounded p-2"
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
          {imprint.type === 'picture' ? 'Logo' : 'Text'} · Plate {imprint.plateNumber}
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
