import { useSex } from '../core/store'
import { poster } from '../data'

export const Tile = ({ ex, className = '', eager }: { ex: string; className?: string; eager?: boolean }) => (
  <div className={`tile ${className}`}>
    <img src={poster(ex, useSex())} alt="" loading={eager ? 'eager' : 'lazy'} />
  </div>
)
