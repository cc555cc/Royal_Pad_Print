import { useId } from 'react'
import { TextField } from './ui.jsx'

// One box per plate, with a button to add another
export default function PlateNumberFields({ plateNumbers, onChange, label = 'Plate numbers' }) {
  const labelId = useId()
  const boxes = plateNumbers.length > 0 ? plateNumbers : [''] // always show at least one box
  return (
    <div className="plate-fields" role="group" aria-labelledby={labelId}>
      <span className="field-label" id={labelId}>{label}</span>
      <div className="plate-boxes">
        {boxes.map((number, index) => (
          <TextField
            key={index}
            label={`Plate number ${index + 1}`}
            hideLabel
            placeholder="e.g. ABC123"
            value={number}
            onChange={(event) => onChange(boxes.map((old, i) => (i === index ? event.target.value : old)))}
            trailing={boxes.length > 1 && (
              <button
                type="button"
                className="clear-button"
                aria-label={`Remove plate ${index + 1}`}
                onClick={() => onChange(boxes.filter((_, i) => i !== index))}
              >
                ✕
              </button>
            )}
          />
        ))}
      </div>
      <button
        type="button"
        className="text-button align-start flush-left"
        disabled={!boxes.at(-1).trim()} // fill in the last box before adding another
        onClick={() => onChange([...boxes, ''])}
      >
        + Add another plate
      </button>
    </div>
  )
}
