const paths = {
  dumbbell: 'M8 12h8M5.500 7v10M8 5.500v13M16 5.500v13M18.500 7v10M3 10v4M21 10v4',
  play: 'M7 4.500v15l12-7.500z',
  pause: 'M6 4h3.500v16H6zM14.500 4H18v16h-3.500z',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  list: 'M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01',
  day: 'M8 5h8a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4zM4 10h16M9 3v4M15 3v4',
  up: 'M4 18l5-6 4 3 7-9M15 6h5v5',
  info: 'M12 11v6M12 7.200h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  arrow: 'M4 12h16M14 6l6 6-6 6',
  search: 'M20 20l-4.500-4.500M17.500 10.750a6.750 6.750 0 1 1-13.500 0 6.750 6.750 0 0 1 13.500 0z',
  clock: 'M12 7.500V12l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  edit: 'M5 19l1-4.500L15.500 5l3.500 3.500L9.500 18zM13 7.500l3.500 3.500',
  turn: 'M20 12c0 2.200-3.600 4-8 4s-8-1.800-8-4 3.600-4 8-4c2.300 0 4.400.500 5.900 1.300M18.500 5.500v4h-4',
  heart: 'M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.200a4.300 4.300 0 0 1 7.500 2.600C19.500 15.400 12 20 12 20z',
  minus: 'M6 12h12',
  plus: 'M12 6v12M6 12h12',
}

export const Icon = ({ name, className }: { name: keyof typeof paths; className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
    <path d={paths[name]} />
  </svg>
)
