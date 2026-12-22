/** The supplied PIK illustration (2000 x 1415). Pins are in image pixels. */
export const MAP_W = 2000
export const MAP_H = 1415
/**
 * Pins only where a supplied destination photo matches an unmistakable landmark on the illustration. The illustration's own
 * numbered markers have no legend, so they are NOT used to place anything. Other destinations get a pin once PTB supplies the legend.
 */
export const MAP_PINS: { id: string; x: number; y: number; basis: 'label' | 'landmark' }[] = [
  { id: 'lands-end-pik2', x: 1012, y: 628, basis: 'landmark' },
  { id: 'pantjoran-pik', x: 1553, y: 612, basis: 'landmark' },
  { id: 'sunset-pier-pik', x: 906, y: 345, basis: 'landmark' },
]
