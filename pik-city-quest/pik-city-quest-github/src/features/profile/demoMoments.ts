import type { Bilingual } from '../../types/home'

/**
 * DEMO moments: fictional sample content that fills an empty "My PIK Moments" page so the layout can be previewed.
 * They are never stored, never counted toward activity, visits or achievements, and disappear after the first real moment.
 * Photos are the verified photos of the named destinations (not stock images of the described scenes).
 */
export interface DemoMoment { id: string; title: Bilingual; place: string; destId: string; date: string; caption: Bilingual; photo: string }
export const DEMO_MOMENTS: DemoMoment[] = [
  { id: 'demo-1', title: { en: 'Sunset by the Sea', id: 'Senja di Tepi Laut' }, place: "Land's End PIK2", destId: 'lands-end-pik2', date: '2026-12-12', photo: 'destinations/lands-end-pik2.webp',
    caption: { en: 'Caught the most beautiful sunset during my weekend escape.', id: 'Menikmati senja paling indah saat liburan akhir pekanku.' } },
  { id: 'demo-2', title: { en: 'A Little Taste of PIK', id: 'Sedikit Cita Rasa PIK' }, place: 'Pantjoran PIK', destId: 'pantjoran-pik', date: '2026-12-10', photo: 'destinations/pantjoran-pik.webp',
    caption: { en: 'Exploring the food spots and enjoying a little culinary adventure.', id: 'Menjelajahi tempat makan dan menikmati petualangan kuliner kecil.' } },
  { id: 'demo-3', title: { en: 'Weekend by the Beach', id: 'Akhir Pekan di Pantai' }, place: 'Aloha PIK2', destId: 'aloha-pik2', date: '2026-12-06', photo: 'destinations/aloha-pik2.webp',
    caption: { en: 'A relaxing afternoon filled with sunshine, good food, and ocean views.', id: 'Sore yang santai dengan sinar matahari, makanan enak, dan pemandangan laut.' } },
  { id: 'demo-4', title: { en: 'Exploring the Waterfront', id: 'Menjelajahi Tepi Air' }, place: 'Cove at Batavia PIK', destId: 'cove-at-batavia-pik', date: '2026-11-29', photo: 'destinations/cove-at-batavia-pik.webp',
    caption: { en: 'A lovely afternoon discovering the waterfront and its surroundings.', id: 'Sore yang menyenangkan menemukan tepi air dan sekitarnya.' } },
  { id: 'demo-5', title: { en: 'A Day of Discovery', id: 'Sehari Penuh Penemuan' }, place: 'By The Sea PIK', destId: 'by-the-sea-pik', date: '2026-11-22', photo: 'destinations/by-the-sea-pik.webp',
    caption: { en: 'Found some interesting corners and enjoyed a little shopping break.', id: 'Menemukan sudut-sudut menarik dan menikmati jeda belanja.' } },
]
