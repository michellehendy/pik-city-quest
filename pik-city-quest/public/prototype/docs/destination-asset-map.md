# Destination, image and area map (content update)

Status: SAMPLE seed data. Nothing here is verified by PIK Tourism Board (PTB) unless stated.
Rule used: an image or area is assigned only when the supplied name/signage states it. Otherwise it stays empty and is flagged.

## Destinations with a photo (8)
| Destination | Image | Basis |
|---|---|---|
| Aloha PIK2 | bg library `alohaStatue` | "ALOHA" lettering visible |
| Sunset Pier PIK | bg library `sunsetPier` | "SUNSET PIER" sign visible |
| East Coast PIK | destinations/east-coast-pik.webp | Sign reads "East … By The Sea" - confirm it is not By The Sea PIK |
| Entertainment District PIK2 | destinations/entertainment-district-pik2.webp | sign visible |
| Fresh Market PIK | destinations/fresh-market-pik.webp | sign visible |
| Indonesia Design District (IDD) PIK2 | destinations/idd-pik2.webp | partial signage |
| Kota Belanda (La Riviera) PIK2 | destinations/kota-belanda-pik2.webp | gate identified |
| Monumen Soekarno-Hatta | destinations/monumen-soekarno-hatta.webp | identified visually (roundabout monument) |

The other 17 destinations show a labelled "Photo coming soon" placeholder.

## Supplied photos NOT matched (need PTB / user to name the destination)
Night aerial lake with "Marketing Gallery" sign; shopping corridor (NAKEDSOL / VALLICE); yachts at jetty; atrium mall with skylight; canal with colourful bridges; waterfront white buildings with ship; dragon gate "HARMONI"; canal with wooden pavilion; lighthouse with "Butterman" cafe. Some are used only as decorative backgrounds, never as a destination photo.

## Areas
Assigned only where the name states it: names ending "PIK2" -> PIK2 (12); "(Riverwalk Island)" -> Riverwalk Island (1).
Pending confirmation (area = null, shown under "Area to be confirmed"): Batavia PIK, By The Sea PIK, Central Market PIK, Cove at Batavia PIK, Dreamville Beach Club PIK, East Coast PIK, Fresh Market PIK, Monumen Soekarno-Hatta, PIK Avenue, Sedayu Indo Golf, Sunset Pier PIK, Urban Farm PIK.
PIK1 and Golf Island therefore list 0 destinations until confirmed. The four illustrated maps are not labelled by area.
The master list says 24 destinations but contains 25 (incl. Little Siam PIK2); all 25 are included.

## Legacy ID mapping (progress preserved)
Old quest -> new quest, applied on read, XP / points / completed missions untouched:
q-trail -> q-pik2-icons; q-coastal -> q-seaside; q-landmark -> q-culture; q-green -> q-pik2-green; q-taste -> q-taste.
Old mission "Pantjoran PIK" removed (not on the master list).

## Needs PTB confirmation
Area of each pending destination, official descriptions, verified website slugs (pattern https://piktourism.com/destination/{custom_url}), mission mechanics, XP, durations, requirements, QR codes (QR missions omitted).


## Update: zone list supplied by PTB contact (user message)
Golf Island: Urban Farm, Batavia, Central Market, Cove at Batavia, East Coast, Pantjoran PIK, By The Sea, Sedayu Indo Golf.
PIK1: Fresh Market, PIK Avenue. PIK2: Entertainment District, Aloha, CBD Beachwalk Pier, Land's End, Greenbelt, Monumen Soekarno-Hatta, Dragon Point, NICE, Community Park, Little Siam (IDD, Kota Belanda, Orange Groves kept in PIK2 by name). Riverwalk Island: Sunset Pier, Si Mian Fo.
Dreamville Beach Club is not on the list: area still to be confirmed. Pantjoran PIK is restored (cover = library gate photo, confirm).
All destination website links now point to https://piktourism.com (user instruction; replaces the earlier per-destination URL plan).

## Update: quests & missions replaced by the PTB "Quest & Mission Options" table
Source of truth: `src/mocks/quest-table.tsv` (20 quests, 124 missions, parsed at load; edit the table, not code). Old sample quests/missions are retired; old quest ids are re-pointed on read (q-trail/q-landmark -> q01, q-pik2-icons/q-coastal/q-seaside -> q04, q-sunset -> q08, q-taste -> q05, q-culture -> q12, q-green/q-pik2-green -> q13, q-golf -> q02, q-lifestyle -> q14). XP, points and completed-mission records are never touched.
Taken from the table as supplied: names, locations, areas, mechanic type, how-it-works text, Free/Paid, Points (treated as XP; points currency = XP/10 sample).
SAMPLE assumptions (pending PTB): duration per mechanic, difficulty from points, special/regular flag, onboarding-interest mapping per quest category, seasonal months (Aug; Jan-Feb; Dec-Jan), "complete every mission" quest rule, Sat/Sun-only lock for rows that say Sat/Sun.
Not enforced in the prototype: GPS, QR, receipts, photo upload, partner codes, social-link checks (demo buttons simulate completion only).
Data issues to confirm: Batavia PIK is Golf Island in the zone list but Riverwalk Island in missions 3.2/3.3/6.4/9.3; Euroasia, White Sand Beach, Miami Beach, Kelenteng Tian Fu Gong, Timezone, Sea-Doo Can-Am, TWA Mangrove, Tzu Chi Center, Taman Doa x2 and the Kepulauan Seribu islands are not in the 25-destination list (shown as location text, not destinations); "Kepulauan Seribu" added as a fifth area; quest 20.1 title says "Five-Area Passport" but lists four areas + Seribu bonus.
Destinations with no mission in the table: CBD Beachwalk Pier, Dragon Point, Dreamville Beach Club, Entertainment District, Fresh Market, Little Siam, NICE, Sedayu Indo Golf, Si Mian Fo.
Map: `public/maps/pik-map.webp` (supplied illustration). 13 pins placed only where a name label or unmistakable landmark is visible; the rest are listed as "not placed".

## Update: photos for 20 destinations (user-supplied, matched by the order of the user's list)
Aloha, Batavia, By The Sea, CBD Beachwalk Pier, Central Market, Community Park, Cove at Batavia, Dragon Point, East Coast, Entertainment District, Fresh Market, Greenbelt, IDD, Kota Belanda, Land's End, Monumen Soekarno-Hatta, NICE (an architectural render, not a site photo), Orange Groves, PIK Avenue, Sedayu Indo Golf -> `public/destinations/<id>.webp`. Sunset Pier keeps the library photo with the visible sign.
Update 2: photos added for Pantjoran PIK, Si Mian Fo, Sunset Pier, Urban Farm and a new destination Tian Fu Gong (Riverwalk Island) (missions 3.4, 7.5, 12.3 now link to it). Still without a photo: Dreamville Beach Club, Little Siam.
Update 3: White Sand Beach PIK2 added as a destination (photo supplied; missions 1.3, 4.1, 8.4, 10.2, 10.3, 13.6, 19.4 link to it).

## Update 4 – Quest discovery + admin (prototype)
- Quests are `QuestRecord`s (`src/services/questStore.ts`) referencing missions by id; the 20 supplied quests are the seed, admins can add more (browser-stored in the prototype; DB shape in `supabase/migrations/0004_quest_admin.sql`, draft).
- Quest status (available/ongoing/completed/upcoming) is per user; availability (draft/published/active/schedule/season) is global.
- Route map uses only the 13 verified pins; straight dotted line = mission order, not a real route. Start/end = first/last mission location text from the table.
- Duration filter buckets and quest-level difficulty (avg mission XP: ≤100 easy, ≤150 medium, ≤200 hard, else expert) are assumptions pending PTB.
