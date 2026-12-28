import { gearName, gears } from '../data'

/** How many were found and which equipment is at hand. */
export const Gear = ({ found, value, onChange }: { found: string; value: string; onChange: (gear: string) => void }) => (
  <div className="found">
    <p role="status">{found}</p>
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Инвентарь">
      <option value="">Любой инвентарь</option>
      {gears.map((name) => (
        <option key={name} value={name}>
          {gearName(name)}
        </option>
      ))}
    </select>
  </div>
)
