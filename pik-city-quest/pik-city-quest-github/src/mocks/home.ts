/**
 * SAMPLE CONTENT. Destination NAMES come from the PTB master list. Everything else is a working draft:
 *  - areaId follows the PTB zone list supplied by the user (Dreamville Beach Club is not on it: null = to be verified).
 *  - cover is set only where the supplied photo carries readable signage of that destination; otherwise null.
 *  - description is set only from what the supplied photo visibly shows; otherwise null ("official text pending").
 *  - missions/quests, XP, durations and completion rules are SAMPLE proposals pending PTB verification.
 * Full tables: docs/destination-asset-map.md
 */
import type { Bilingual, Cover, Difficulty, MissionKind, QuestCategory, QuestType } from '../types/home'
import type { InterestId } from '../features/onboarding/interests'

const SITE = 'https://piktourism.com'
const AERIAL = 'bg-pik.webp'
const b = (id: string, en: string): Bilingual => ({ id, en })
const photo = (src: string, x = 50, y = 50, zoom = 1): Cover => ({ src, x, y, zoom })
const D = (f: string) => `destinations/${f}.webp`

/** Area card art: crops of the supplied PIK illustration (not destination photos). Descriptions pending from PTB. */
export const AREAS_SEED = [
  { id: 'pik1', name: 'PIK1', description: null as Bilingual | null, cover: photo(AERIAL, 18, 32, 2.3) },
  { id: 'golf-island', name: 'Golf Island', description: null, cover: photo(AERIAL, 88, 40, 2.4) },
  { id: 'riverwalk-island', name: 'Riverwalk Island', description: null, cover: photo(AERIAL, 80, 62, 2.4) },
  { id: 'pik2', name: 'PIK2', description: null, cover: photo(AERIAL, 58, 72, 2.2) },
  { id: 'kepulauan-seribu', name: 'Kepulauan Seribu', description: null, cover: null },
]

type DestSeed = { id: string; name: string; areaId: string | null; category: InterestId | null; cover: Cover | null; description: Bilingual | null; websiteUrl: string; note?: string }
const dest = (id: string, name: string, areaId: string | null, category: InterestId | null, cover: Cover | null = null, description: Bilingual | null = null, note?: string): DestSeed =>
  ({ id, name, areaId, category, cover, description, websiteUrl: SITE, note })

export const DESTINATIONS_SEED: DestSeed[] = [
  dest('aloha-pik2', 'Aloha PIK2', 'pik2', 'entertainment_beaches', photo(D('aloha-pik2'), 50, 80, 1),
    b('Patung raksasa berkalung bunga di samping tulisan ALOHA, di area berpasir dengan pohon kelapa.', 'A giant flower-garlanded statue beside the ALOHA sign, on a sandy area with coconut palms.')),
  dest('batavia-pik', 'Batavia PIK', 'golf-island', null, photo(D('batavia-pik'), 50, 55, 1),
    b('Jembatan berpagar dengan lampu hangat melintasi air, dikelilingi paviliun dan bangunan tepi air, difoto malam hari.', 'A warmly lit railed bridge crossing the water, surrounded by pavilions and waterside buildings, photographed at night.')),
  dest('by-the-sea-pik', 'By The Sea PIK', 'golf-island', 'entertainment_beaches', photo(D('by-the-sea-pik'), 50, 50, 1),
    b('Lorong toko beratap dengan taman di tengah dan papan toko seperti NAKEDSOL dan VALLICE.', 'A covered shopping walkway with a central planter and shopfront signs such as NAKEDSOL and VALLICE.')),
  dest('cbd-beachwalk-pier-pik2', 'CBD Beachwalk Pier PIK2', 'pik2', 'entertainment_beaches', photo(D('cbd-beachwalk-pier-pik2'), 50, 70, 1),
    b('Dermaga apung dengan beberapa yacht dan jet ski, dengan jembatan kayu panjang di belakangnya.', 'A floating jetty with several yachts and jet skis, and a long timber walkway behind it.')),
  dest('central-market-pik', 'Central Market PIK', 'golf-island', 'culinary_photo', photo(D('central-market-pik'), 50, 50, 1),
    b('Atrium bertingkat dengan kubah kaca di langit-langit, pepohonan di dalam, dan kafe di lantai dasar.', 'A multi-level atrium with a glass skylight, trees inside and cafés on the ground floor.')),
  dest('community-park-pik2', 'Community Park PIK2', 'pik2', 'green_lifestyle', photo(D('community-park-pik2'), 50, 50, 1),
    b('Jembatan dan jalur berwarna merah, oranye, kuning, dan merah muda melintasi kanal di taman tepi laut.', 'Red, orange, yellow and pink bridges and paths crossing a canal in a waterfront park.')),
  dest('cove-at-batavia-pik', 'Cove at Batavia PIK', 'golf-island', null, photo(D('cove-at-batavia-pik'), 50, 55, 1),
    b('Promenade tepi air dengan bangunan putih, kapal layar kayu, dan tepian kanal.', 'A waterfront promenade with white buildings, a wooden sailing ship and a canal edge.')),
  dest('dragon-point-pik2', 'Dragon Point PIK2', 'pik2', null, photo(D('dragon-point-pik2'), 50, 50, 1),
    b('Gerbang bergaya Tionghoa bertuliskan “HARMONY” dengan patung naga emas panjang di tepi jalan.', 'A Chinese-style gate reading “HARMONY” with a long golden dragon sculpture beside the road.')),
  dest('dreamville-beach-club-pik', 'Dreamville Beach Club PIK', null, 'entertainment_beaches'),
  dest('east-coast-pik', 'East Coast PIK', 'golf-island', 'culinary_photo', photo(D('east-coast-pik'), 50, 60, 1),
    b('Deretan gerai dan kafe tepi jalan dengan papan neon hijau bertuliskan “East … By The Sea”.', 'A row of street-side outlets and cafés with a green neon “East … By The Sea” sign.'), 'Sign reads "East … By The Sea"; assigned to East Coast by the user (photo list order)'),
  dest('entertainment-district-pik2', 'Entertainment District PIK2', 'pik2', 'entertainment_beaches', photo(D('entertainment-district-pik2'), 50, 60, 1),
    b('Huruf-huruf warna-warni bertuliskan “Entertainment District” di bawah kanopi berbentuk segitiga.', 'Colourful letters spelling “Entertainment District” under a triangulated canopy.')),
  dest('fresh-market-pik', 'Fresh Market PIK', 'pik1', 'culinary_photo', photo(D('fresh-market-pik'), 50, 55, 1),
    b('Bangunan pasar dengan papan “Fresh Market” dan kanopi melengkung.', 'A market building with a “Fresh Market” sign and a curved canopy.')),
  dest('greenbelt-pik2', 'Greenbelt PIK2', 'pik2', 'green_lifestyle', photo(D('greenbelt-pik2'), 50, 60, 1),
    b('Danau tenang dengan rerumputan, pepohonan, dan perahu kayu berisi tanaman di dermaga.', 'A calm lake with reeds and trees, and a wooden boat planted with greenery on the deck.')),
  dest('idd-pik2', 'Indonesia Design District (IDD) PIK2', 'pik2', 'culinary_photo', photo(D('idd-pik2'), 50, 60, 1),
    b('Instalasi cahaya geometris di depan paviliun kayu saat senja.', 'A geometric light sculpture in front of a timber pavilion at dusk.')),
  dest('kota-belanda-pik2', 'Kota Belanda (La Riviera) PIK2', 'pik2', 'culture_spiritual', photo(D('kota-belanda-pik2'), 50, 55, 1),
    b('Gerbang “The Market Kota Belanda” dengan kincir angin mini dan balon udara dekoratif.', 'The “The Market Kota Belanda” gate with miniature windmills and decorative hot-air balloons.')),
  dest('lands-end-pik2', "Land's End PIK2", 'pik2', null, photo(D('lands-end-pik2'), 50, 55, 1),
    b('Mercusuar putih dengan kafe “Butterman” dan halaman rumput di tepi laut.', 'A white lighthouse with a “Butterman” café and a lawn by the sea.')),
  dest('monumen-soekarno-hatta', 'Monumen Soekarno-Hatta', 'pik2', 'culture_spiritual', photo(D('monumen-soekarno-hatta'), 50, 55, 1),
    b('Monumen dua tokoh di tengah bundaran jalan, dengan gedung kembar di belakangnya.', 'A monument of two figures at the centre of a roundabout, twin towers behind.')),
  dest('nice-pik2', 'NICE PIK2', 'pik2', null, photo(D('nice-pik2'), 50, 50, 1),
    b('Gerbang masuk “Gate A” dengan logo NICE (gambar rendering, bukan foto lokasi).', 'The “Gate A” entrance with the NICE logo (an architectural rendering, not a site photo).'), 'Image is an architectural rendering, not a site photo; replace when a real photo exists.'),
  dest('orange-groves-pik2', 'Orange Groves PIK2', 'pik2', null, photo(D('orange-groves-pik2'), 50, 55, 1),
    b('Area taman dan kuliner terbuka dengan kolam, jembatan kayu, dan area bermain merah, difoto dari udara saat senja.', 'An open-air garden and dining area with ponds, a timber bridge and a red play area, photographed from above at dusk.')),
  dest('pantjoran-pik', 'Pantjoran PIK', 'golf-island', 'culture_spiritual', photo(D('pantjoran-pik'), 50, 45, 1),
    b('Pagoda bertingkat berwarna merah dan emas di jalan bergaya Tionghoa, dengan bunga sakura buatan dan lampu jalan.', 'A tiered red-and-gold pagoda on a Chinese-style street, with blossom branches and street lamps.')),
  dest('pik-avenue', 'PIK Avenue', 'pik1', null, photo(D('pik-avenue'), 50, 50, 1),
    b('Atrium mal bertingkat berlangit-langit kaca dengan spanduk “PIK” dan bazar di lantai dasar.', 'A multi-level mall atrium under a glass roof, with a “PIK” banner and a bazaar on the ground floor.')),
  dest('sedayu-indo-golf', 'Sedayu Indo Golf', 'golf-island', 'green_lifestyle', photo(D('sedayu-indo-golf'), 50, 55, 1),
    b('Lapangan golf dengan danau berair mancur, bunker pasir, dan gedung klub berjam di latar belakang.', 'A golf course with a fountain lake, sand bunkers and a clubhouse with a clock tower behind.')),
  dest('si-mian-fo-riverwalk-island', 'Si Mian Fo (Riverwalk Island)', 'riverwalk-island', 'culture_spiritual', photo(D('si-mian-fo-riverwalk-island'), 50, 55, 1),
    b('Paviliun beratap hijau dengan ornamen emas dan altar di halaman berubin luas saat senja.', 'A green-roofed pavilion with gold ornaments and an altar, on a wide tiled courtyard at dusk.')),
  dest('sunset-pier-pik', 'Sunset Pier PIK', 'riverwalk-island', 'entertainment_beaches', photo(D('sunset-pier-pik'), 50, 50, 1),
    b('Gerbang bertuliskan “Sunset Pier” dengan tiga panel kaca patri bergambar matahari dan jam.', 'The “Sunset Pier” entrance with three stained-glass panels showing a sun and a clock.')),
  dest('urban-farm-pik', 'Urban Farm PIK', 'golf-island', 'green_lifestyle', photo(D('urban-farm-pik'), 50, 50, 1),
    b('Huruf besar warna-warni bertuliskan “URBAN FARM” dengan tanaman dan peti kayu di plaza.', 'Large colourful “URBAN FARM” letters with plants and wooden crates on a plaza.')),
  dest('tian-fu-gong-riverwalk-island', 'Tian Fu Gong (Riverwalk Island)', 'riverwalk-island', 'culture_spiritual', photo(D('tian-fu-gong-riverwalk-island'), 50, 45, 1),
    b('Bangunan kuil bertingkat merah dan emas dengan lampion merah di bawah langit biru.', 'A tiered red-and-gold temple building with red lanterns under a blue sky.'), 'Added from the supplied photo list; not in the original 25-destination master list. Missions refer to it as Kelenteng Tian Fu Gong.'),
  dest('white-sand-beach-pik2', 'White Sand Beach PIK2', 'pik2', 'entertainment_beaches', photo(D('white-sand-beach-pik2'), 50, 55, 1),
    b('Pantai berpasir putih dengan tulisan “White Sand Beach”, pohon kelapa, dan hamparan rumput di tepinya.', 'A white-sand beach with a “White Sand Beach” sign, coconut palms and a grass verge.'), 'Added from the supplied photo; not in the original 25-destination master list. Area taken from the mission table (PIK 2).'),
  dest('little-siam-pik2', 'Little Siam PIK2', 'pik2', null),
]
// ---------- Quests & missions: parsed from the PTB "Quest & Mission Options" table (quest-table.tsv) ----------
// Everything in the table (names, locations, areas, mechanics, free/paid, points) is the user-supplied content.
// SAMPLE assumptions added by us, pending PTB: duration per mechanic, difficulty (from points), special/regular flag,
// onboarding-interest mapping, seasonal months, the "Points" column is treated as XP, and the quest completion rule.
import QUEST_TSV from './quest-table.tsv?raw'

const KIND_OF: Record<string, MissionKind> = { 'Check-in': 'checkin', Photo: 'photo', Quiz: 'quiz', 'Explore & Discover': 'explore', Culinary: 'culinary', 'Multi-Location': 'multi', Activity: 'activity', Collection: 'collection', Event: 'event', 'Social Sharing': 'social' }
const MINUTES: Record<MissionKind, number> = { checkin: 10, photo: 15, quiz: 10, explore: 25, culinary: 45, multi: 60, activity: 45, collection: 90, event: 90, social: 10 }
const AREA_OF: Record<string, string | null> = { 'PIK 1': 'pik1', 'Golf Island': 'golf-island', 'Riverwalk Island': 'riverwalk-island', 'PIK 2': 'pik2', 'Kepulauan Seribu': 'kepulauan-seribu', 'Multi-Area': null }
const CAT_OF: Record<string, QuestCategory> = { Explore: 'explore', 'Hidden Gems': 'hidden_gems', Culinary: 'culinary', Lifestyle: 'lifestyle', Family: 'family', 'Pet-Friendly': 'pet_friendly', Culture: 'culture', Adventure: 'adventure', 'Weekend & Seasonal': 'weekend_seasonal', 'Island Escape': 'island_escape', Events: 'events' }
const INTERESTS_OF: Record<QuestCategory, InterestId[]> = {
  explore: ['entertainment_beaches', 'culture_spiritual'], hidden_gems: ['green_lifestyle', 'culture_spiritual'], culinary: ['culinary_photo'], lifestyle: ['entertainment_beaches', 'culinary_photo'],
  family: ['green_lifestyle', 'entertainment_beaches'], pet_friendly: ['green_lifestyle'], culture: ['culture_spiritual'], adventure: ['green_lifestyle'],
  weekend_seasonal: ['entertainment_beaches'], island_escape: ['entertainment_beaches'], events: ['culture_spiritual', 'entertainment_beaches'],
}
const SPECIAL = ['01', '03', '16', '17', '18', '20']
/** Seasonal windows. Labels come from the table; the month numbers are SAMPLE (Imlek moves each year). */
const SEASON: Record<string, { label: string; months: number[] }> = {
  '17': { label: 'August', months: [8] }, '18': { label: 'Chinese New Year', months: [1, 2] }, '19': { label: 'Dec – early Jan', months: [12, 1] },
}
/** Table rows that the table itself restricts to Saturday/Sunday. */
const WEEKEND_ONLY = ['9.1', '15.2', '15.3', '15.4', '15.5', '19.3']
const slug = (n: string) => n.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const diffOf = (xp: number): Difficulty => (xp <= 100 ? 'easy' : xp <= 150 ? 'medium' : 'hard')

export type MSeed = { id: string; number: string; questId: string; kind: MissionKind; name: Bilingual; description: Bilingual; instructions: Bilingual; requirements: Bilingual
  destinationId: string | null; locationName: string; areaId: string | null; areaLabel: string; paid: boolean; minutes: number; xp: number; points: number
  difficulty: Difficulty; interests: InterestId[]; repeat: 'daily' | 'once'; days: number[] | null; endDate: string | null; seasonMonths: number[] | null }
type QSeed = { id: string; slug: string; name: Bilingual; description: Bilingual; category: QuestCategory; difficulty: Difficulty; type: QuestType; interests: InterestId[]; popularity: number
  dests: string[]; seasonLabel: string | null; seasonMonths: number[] | null; missionIds: string[] }

const parsed: { q: QSeed; missions: MSeed[] }[] = []
for (const line of QUEST_TSV.split('\n')) {
  if (!line.trim()) continue
  const f = line.split('|')
  if (f[0] === '#Q') {
    const num = f[1]; const cat = CAT_OF[f[3]]; const season = SEASON[num]
    parsed.push({ missions: [], q: { id: `q${num}`, slug: `${num}-${slug(f[2])}`, name: b(f[2], f[2]), description: b(f[4], f[4]), category: cat, difficulty: 'easy', type: SPECIAL.includes(num) ? 'special' : 'regular',
      interests: INTERESTS_OF[cat], popularity: 100 - Number(num) * 3, dests: [], seasonLabel: season?.label ?? null, seasonMonths: season?.months ?? null, missionIds: [] } })
    continue
  }
  const [number, name, location, area, type, how, fp, pts, dest] = f
  const cur = parsed[parsed.length - 1]; const kind = KIND_OF[type]; const xp = Number(pts); const paid = fp === 'Paid'
  if (!kind || !(area in AREA_OF)) throw new Error(`quest-table: bad row ${number}`)
  const bi = (t: string) => b(t, t)
  cur.missions.push({ id: `m-${number.replace('.', '-')}`, number, questId: cur.q.id, kind, name: bi(name), description: bi(how), instructions: bi(how),
    requirements: b(paid ? 'Berbayar: perlu pembelian/biaya (bukti sesuai petunjuk).' : 'Gratis.', paid ? 'Paid: a purchase or fee is needed (proof as described).' : 'Free.'),
    destinationId: dest || null, locationName: location, areaId: AREA_OF[area], areaLabel: area, paid, minutes: MINUTES[kind], xp, points: Math.round(xp / 10), difficulty: diffOf(xp),
    interests: cur.q.interests, repeat: 'daily', days: WEEKEND_ONLY.includes(number) ? [0, 6] : null, endDate: null, seasonMonths: cur.q.seasonMonths })
}
export const MISSIONS_SEED: MSeed[] = parsed.flatMap((x) => x.missions)
for (const { q, missions } of parsed) {
  q.missionIds = missions.map((m) => m.id)
  q.dests = [...new Set(missions.map((m) => m.destinationId).filter((d): d is string => !!d))]
  q.difficulty = diffOf(missions.reduce((s, m) => s + m.xp, 0) / missions.length)
}
const destById = (id: string | null) => (id ? DESTINATIONS_SEED.find((x) => x.id === id) ?? null : null)
const REQ_QUEST = b('Selesaikan semua misi dalam quest ini (aturan contoh, menunggu konfirmasi PTB).', 'Complete every mission in this quest (sample rule, pending PTB confirmation).')
export const QUESTS_SEED = parsed.map(({ q, missions }) => {
  const checkpoints = missions.map((m) => ({ destinationId: m.destinationId, destinationName: m.locationName, name: m.name, minutes: m.minutes, xp: m.xp, missionId: m.id }))
  const areas = [...new Set(missions.map((m) => m.areaId).filter((a): a is string => !!a))]
  return { ...q, checkpoints, xp: checkpoints.reduce((s, c) => s + c.xp, 0), requirements: REQ_QUEST,
    cover: missions.map((m) => destById(m.destinationId)?.cover).find(Boolean) ?? null,
    areaIds: areas, areaUnverified: false, destinationIds: q.dests }
})

/** Earlier sample quest ids -> the quest that now covers the same ground (progress is re-pointed on read, XP never touched). */
export const LEGACY_QUEST_MAP: Record<string, string> = {
  'q-trail': 'q01', 'q-landmark': 'q01', 'q-pik2-icons': 'q04', 'q-coastal': 'q04', 'q-seaside': 'q04', 'q-sunset': 'q08', 'q-taste': 'q05', 'q-culture': 'q12',
  'q-green': 'q13', 'q-pik2-green': 'q13', 'q-golf': 'q02', 'q-lifestyle': 'q14',
}

export const PLAYERS_SEED: { id: string; name: string; xp: number; reachedAt: number; optOut?: boolean }[] = [
  ['Raka', 8420], ['Sinta', 7910], ['Dimas', 7310], ['Putri', 6880], ['Bagas', 6120], ['Nadia', 5890], ['Fajar', 5400],
  ['Citra', 4980], ['Arya', 4510], ['Lestari', 4120], ['Kevin', 3700], ['Maya', 3340], ['Rizky', 3010], ['Aulia', 2720],
  ['Hendra', 2450], ['Tania', 2120], ['Yoga', 1860], ['Dewi', 1520], ['Bima', 1210], ['Salsa', 940],
].map(([name, xp], i) => ({ id: `sample-${i}`, name: name as string, xp: xp as number, reachedAt: 1_700_000_000 + i * 1000, optOut: i === 6 }))
