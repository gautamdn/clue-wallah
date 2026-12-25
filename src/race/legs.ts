// The first season: five legs, one country each, in OpenCities' 3D maps.
// Every fact was checked against its source page on 2026-12-25. Clues name the place, so the race is about getting there, not guessing.

export type LatLon = [lat: number, lon: number];
export type Stop = { id: string; name: string; at: LatLon; clue: string; learn: string; source: string };
/** One step of a leg: a stop, or a fork between two stops where the farther one pays coins. `solo` means on foot only. */
export type Step = { stop: string; solo?: boolean } | { fork: [near: string, far: string] };
export type Leg = {
  n: number;
  country: string;
  flag: string;
  city: string;
  /** OpenCities place id, served from public/places. */
  place: string;
  center: LatLon;
  hello: string;
  steps: Step[];
  /** The last stop, where teams check in. */
  checkIn: string;
};

const CHECKED = "2026-12-25";
export const FACTS_CHECKED = CHECKED;

export const STOPS: Record<string, Stop> = {
  // Mumbai
  w28845634: { id: "w28845634", name: "Gateway of India", at: [18.921963, 72.834563], clue: "Find the Gateway of India, the yellow basalt arch on Mumbai's harbour front.", learn: "Built to honour a royal visit, the arch later watched the final British ship sail away as colonial rule ended.", source: "https://www.incredibleindia.gov.in/en/maharashtra/mumbai/the-gateway-of-india" },
  w107441516: { id: "w107441516", name: "Chhatrapati Shivaji Maharaj Terminus", at: [18.939856, 72.835361], clue: "Head for Chhatrapati Shivaji Maharaj Terminus, the domed Gothic railway station.", learn: "This Victorian Gothic station took 10 years to build. UNESCO says more than three million commuters use it every day.", source: "https://whc.unesco.org/en/list/945" },
  w970357483: { id: "w970357483", name: "Haji Ali Dargah", at: [18.982754, 72.808855], clue: "Find Haji Ali Dargah, the white shrine on a tiny islet off Mumbai's shore.", learn: "The shrine sits on an islet about 500 metres offshore, reached along a causeway with the sea on both sides, walkable at low tide.", source: "https://www.incredibleindia.gov.in/en/maharashtra/mumbai/haji-ali-dargah" },
  w206808196: { id: "w206808196", name: "CSMVS Museum", at: [18.926839, 72.832649], clue: "Visit CSMVS, the domed museum once called the Prince of Wales Museum.", learn: "This century-old museum earned the Indian Green Building Council's top rating, Platinum, for its environmental management.", source: "https://csmvs.in/who-are-we" },
  w1466720480: { id: "w1466720480", name: "Rajabai Clock Tower", at: [18.929666, 72.830037], clue: "Find the Rajabai Clock Tower, the Gothic tower on Mumbai University's Fort campus.", learn: "Merchant Premchand Roychand paid for the tower and named it after his mother, Rajabai.", source: "https://mu.ac.in/?p=5803" },
  // Tokyo
  r4247312: { id: "r4247312", name: "Tokyo Tower", at: [35.658589, 139.745447], clue: "Find Tokyo Tower, the orange-and-white lattice tower over Minato.", learn: "There were no computers when Tokyo Tower was designed, so every calculation was done by hand.", source: "https://www.nippon.com/en/japan-glances/jg00136/tokyo-tower.html" },
  w288269147: { id: "w288269147", name: "Tokyo Skytree", at: [35.710045, 139.810717], clue: "Head for Tokyo Skytree, the 634-metre tower soaring over Sumida.", learn: "Its height is a pun: 6-3-4 can be read as \"Musashi\", an old name for the Tokyo region.", source: "https://www.japan-guide.com/e/e3064.html" },
  w91008673: { id: "w91008673", name: "Sensō-ji", at: [35.714681, 139.796747], clue: "Find Sensō-ji, Tokyo's oldest temple, in Asakusa.", learn: "The temple's main Kannon statue is kept hidden, and Sensō-ji says even its chief priests have never seen it.", source: "https://senso-ji.jp/english/" },
  r4856156: { id: "r4856156", name: "Tokyo Station", at: [35.681219, 139.766031], clue: "Find Tokyo Station, the long red-brick station with twin domes.", learn: "When it was restored to its 1914 look, the station got two new basement floors to hold earthquake isolators.", source: "https://www.tobunken.go.jp/materials/nenshi-en/1018111.html" },
  w617560918: { id: "w617560918", name: "Shibuya Scramble Square", at: [35.658394, 139.702211], clue: "Head to Shibuya Scramble Square, the glass skyscraper with a rooftop deck.", learn: "Its rooftop, SHIBUYA SKY, is open to the air 229 metres up. On a clear day you can see Mt. Fuji.", source: "https://www.gotokyo.org/en/spot/1749/index.html" },
  // Paris
  w5013364: { id: "w5013364", name: "Eiffel Tower", at: [48.85826, 2.2945], clue: "Find the Eiffel Tower, the iron lattice tower beside the Seine.", learn: "It is repainted about every seven years, mostly by hand, in three shades: darker at the base, lighter at the top.", source: "https://www.toureiffel.paris/en/the-monument/painting-eiffel-tower" },
  r3262297: { id: "r3262297", name: "Louvre Palace", at: [48.860972, 2.335563], clue: "Head for the Louvre, the old royal palace with a glass pyramid in its courtyard.", learn: "The Louvre began in 1190 as a fortress. It only became a museum in 1793.", source: "https://presse.louvre.fr/le-musee-du-louvre/" },
  w201611261: { id: "w201611261", name: "Notre-Dame", at: [48.853066, 2.349683], clue: "Find Notre-Dame, the twin-towered cathedral on the Île de la Cité.", learn: "In 1971 tightrope walker Philippe Petit crossed a wire between Notre-Dame's towers, three years before his Twin Towers walk.", source: "https://www.paris.fr/pages/notre-dame-de-paris-des-rois-sans-tete-a-philippe-petit-une-histoire-qui-donne-le-tournis-29389" },
  w226413508: { id: "w226413508", name: "Arc de Triomphe", at: [48.873778, 2.295041], clue: "Head for the Arc de Triomphe, the giant arch at the top of the Champs-Élysées.", learn: "Every evening at 6:30 p.m. the flame at the Unknown Soldier's tomb is rekindled. It never stopped, even during the 1940–44 occupation.", source: "https://www.cheminsdememoire.gouv.fr/en/arc-de-triomphe" },
  w23762981: { id: "w23762981", name: "Sacré-Cœur", at: [48.886747, 2.343023], clue: "Climb to Sacré-Cœur, the white-domed basilica on Montmartre hill.", learn: "It is built from Château-Landon stone, which turns whiter when rainwater touches it.", source: "https://www.paris.fr/pages/le-sacre-coeur-de-montmartre-qui-fete-ses-150-ans-n-a-pas-pris-une-ride-30567" },
  // New York
  w32965412: { id: "w32965412", name: "Statue of Liberty", at: [40.68933, -74.044574], clue: "Find the Statue of Liberty, the copper lady with a torch in New York Harbor.", learn: "Her copper skin is about as thick as two pennies. She started out brown and took about 30 years to turn green.", source: "https://www.nps.gov/stli/faqs.htm" },
  w34633854: { id: "w34633854", name: "Empire State Building", at: [40.748421, -73.985674], clue: "Find the Empire State Building, the Art Deco skyscraper in Midtown.", learn: "It took just 410 days to build, and lightning strikes it about 25 times a year.", source: "https://www.esbnyc.com/about/facts-figures" },
  w375157262: { id: "w375157262", name: "Brooklyn Bridge", at: [40.705685, -73.99634], clue: "Get to the Brooklyn Bridge, the stone-towered bridge over the East River.", learn: "In 1884 P.T. Barnum led 21 elephants and 17 camels across the bridge, with Jumbo at the back.", source: "https://www.history.com/articles/brooklyn-bridge-elephant-procession-p-t-barnum-jumbo-1884" },
  w42500770: { id: "w42500770", name: "Chrysler Building", at: [40.751433, -73.975518], clue: "Find the Chrysler Building, the Art Deco tower with a shining steel crown.", learn: "Its spire was secretly built inside the dome and hoisted out, making it the world's tallest building from 1930 to 1931.", source: "https://old.skyscraper.org/EXHIBITIONS/TEN_TOPS/chrysler.php" },
  w713565776: { id: "w713565776", name: "One World Trade Center", at: [40.713002, -74.013186], clue: "Head for One World Trade Center, the tallest tower in Lower Manhattan.", learn: "It is 1,776 feet tall to match the year of American independence. The spire alone is 408 feet.", source: "https://old.skyscraper.org/EXHIBITIONS/TEN_TOPS/onewtc.php" },
  // Rio de Janeiro
  w273632542: { id: "w273632542", name: "Sugarloaf Cable Car", at: [-22.950358, -43.16026], clue: "Find the Sugarloaf Cable Car station in Urca, below Sugarloaf Mountain.", learn: "About 577 people rode Brazil's first cable car on opening day. It has since carried more than 50 million visitors.", source: "https://bondinho.com.br/en/institucional" },
  w154966398: { id: "w154966398", name: "Arcos da Lapa", at: [-22.91302, -43.179949], clue: "Find the Arcos da Lapa, the white arched aqueduct in Lapa.", learn: "The arches were built in the 1700s to carry water. Today they carry the bonde tram up to Santa Teresa.", source: "https://www.lonelyplanet.com/brazil/rio-de-janeiro/attractions/arcos-da-lapa/a/poi-sig/395599/363153" },
  w107748847: { id: "w107748847", name: "Theatro Municipal", at: [-22.909099, -43.176575], clue: "Find the Theatro Municipal, Rio's grand gold-trimmed theatre downtown.", learn: "Its design was inspired by the Paris Opera, and a 350-kilogram eagle sits on its roof.", source: "https://riotur.rio/que_fazer/theatro-municipal/" },
  r22756127: { id: "r22756127", name: "Copacabana Palace", at: [-22.966984, -43.1789], clue: "Find the Copacabana Palace, the grand white hotel facing the beach.", learn: "When it opened in 1923, the hotel had more than 1,000 staff for just 230 rooms.", source: "https://www.belmond.com/stories/belmond-legends-copacabana-palace" },
  w372720167: { id: "w372720167", name: "Museum of Tomorrow", at: [-22.894472, -43.179541], clue: "Head for the Museum of Tomorrow, the spiky white museum on the waterfront.", learn: "It uses water from Guanabara Bay to help cool the building, and its roof spines tilt to follow the sun.", source: "https://www.ice.org.uk/what-is-civil-engineering/infrastructure-projects/museum-of-tomorrow" },
};

export const LEGS: Leg[] = [
  { n: 1, country: "India", flag: "🇮🇳", city: "Mumbai", place: "in/mumbai", center: [18.952, 72.826], hello: "Namaste, Mumbai! Start on the harbour front and finish at a shrine in the sea.",
    steps: [{ stop: "w28845634", solo: true }, { stop: "w206808196" }, { fork: ["w1466720480", "w107441516"] }], checkIn: "w970357483" },
  { n: 2, country: "Japan", flag: "🇯🇵", city: "Tokyo", place: "jp/tokyo", center: [35.68, 139.76], hello: "Konnichiwa, Tokyo! Two towers, a temple and a station stand between you and the check-in.",
    steps: [{ stop: "r4247312", solo: true }, { fork: ["r4856156", "w617560918"] }, { stop: "w91008673" }], checkIn: "w288269147" },
  { n: 3, country: "France", flag: "🇫🇷", city: "Paris", place: "fr/paris", center: [48.8566, 2.3522], hello: "Bonjour, Paris! Iron, arches, glass and a cathedral on an island.",
    steps: [{ stop: "w5013364", solo: true }, { stop: "w226413508" }, { fork: ["r3262297", "w23762981"] }], checkIn: "w201611261" },
  { n: 4, country: "USA", flag: "🇺🇸", city: "New York", place: "us/new-york", center: [40.7128, -74.006], hello: "Hello, New York! Start downtown and check in under a steel crown.",
    steps: [{ stop: "w713565776", solo: true }, { fork: ["w375157262", "w32965412"] }, { stop: "w34633854" }], checkIn: "w42500770" },
  { n: 5, country: "Brazil", flag: "🇧🇷", city: "Rio de Janeiro", place: "br/rio-de-janeiro", center: [-22.9068, -43.1729], hello: "Olá, Rio! From the cable car to the beach, then into the old centre.",
    steps: [{ stop: "w273632542" }, { stop: "r22756127" }, { fork: ["w154966398", "w372720167"] }], checkIn: "w107748847" },
];

/** Metres between two points on the ground. */
export function metres(a: LatLon, b: LatLon) {
  const k = 111320, c = Math.cos(((a[0] + b[0]) / 2) * Math.PI / 180);
  return Math.hypot((a[0] - b[0]) * k, (a[1] - b[1]) * k * c);
}

/** The stops of a leg in order, taking `picks[i]` (0 near, 1 far) at each fork. */
export function routeOf(leg: Leg, picks: number[] = []): Stop[] {
  let f = 0;
  const ids = leg.steps.map((s) => ("stop" in s ? s.stop : s.fork[picks[f++] ?? 0]!));
  return [...ids, leg.checkIn].map((id) => STOPS[id]!);
}

/** Coins: what moving faster costs, and what the far side of a fork pays. */
export const COINS = { start: 60, car: 15, shortcut: 40, farFork: 25 };
