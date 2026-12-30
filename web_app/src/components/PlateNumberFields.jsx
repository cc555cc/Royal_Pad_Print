import { TextField } from './ui.jsx'

// One box per plate, with a button to add another
export default function PlateNumberFields({ plateNumbers, onChange, label = 'Plate number' }) {
  const boxes = plateNumbers.length > 0 ? plateNumbers : [''] // always show at least one box
  return (
    <div className="stack">
      {boxes.map((number, index) => (
        <div className="row" key={index}>
          <TextField
            className="grow"
            label={boxes.length > 1 ? `${label} ${index + 1}` : label}
            placeholder="e.g. ABC123"
            value={number}
            onChange={(event) => onChange(boxes.map((old, i) => (i === index ? event.target.value : old)))}
          />
          {boxes.length > 1 && (
            <button
              type="button"
              className="text-button"
              aria-label={`Remove plate ${index + 1}`}
              onClick={() => onChange(boxes.filter((_, i) => i !== index))}
            >
              Remove
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        className="text-button align-start"
        disabled={!boxes.at(-1).trim()} // fill in the last box before adding another
        onClick={() => onChange([...boxes, ''])}
      >
        + Add another plate
      </button>
    </div>
  )
}
