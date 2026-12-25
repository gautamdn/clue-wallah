import type { City } from "./types.ts";

// Preview only: opens from the #bombay link, not in the daily rotation yet.
// Places marked "estimate" still need checking on a map before Bombay goes live.
const WIKI = "https://en.wikipedia.org/wiki/";

export const bombay: City = {
  id: "bombay",
  name: "Bombay",
  short: "BOM",
  status: "preview",
  launch: "2026-12-25",
  bounds: { south: 18.9185, west: 72.819, north: 18.947, east: 72.84 },
  start: { lat: 18.9416, lon: 72.8352, heading: 200, label: "outside CSMT" },
  vehicle: "cycle",
  places: [
    { id: "stthomas", name: "St Thomas Cathedral", lat: 18.93167, lon: 72.83361, source: WIKI + "St._Thomas_Cathedral,_Mumbai" },
    { id: "churchgate", name: "Churchgate Station", lat: 18.9353, lon: 72.827, source: "estimate" },
    { id: "flora", name: "Flora Fountain", lat: 18.9325, lon: 72.8317, source: WIKI + "Flora_Fountain" },
    { id: "kalaghoda", name: "Kala Ghoda", lat: 18.9307, lon: 72.8331, source: WIKI + "Kala_Ghoda" },
    { id: "gateway", name: "Gateway of India", lat: 18.92198, lon: 72.83466, source: WIKI + "Gateway_of_India" },
    { id: "taj", name: "Taj Mahal Palace", lat: 18.922, lon: 72.8333, source: WIKI + "Taj_Mahal_Palace_Hotel" },
    { id: "watsons", name: "Esplanade Mansion", lat: 18.9283, lon: 72.8311, source: WIKI + "Esplanade_Mansion,_Mumbai" },
    { id: "regal", name: "Regal Cinema", lat: 18.9255, lon: 72.8322, source: "estimate" },
    { id: "csmt", name: "CSMT", lat: 18.9398, lon: 72.8354, source: WIKI + "Chhatrapati_Shivaji_Maharaj_Terminus" },
    { id: "bse", name: "Bombay Stock Exchange", lat: 18.929681, lon: 72.833589, source: WIKI + "Bombay_Stock_Exchange" },
    { id: "eros", name: "Eros Cinema", lat: 18.9338, lon: 72.8265, source: "estimate" },
    { id: "rajabai", name: "Rajabai Clock Tower", lat: 18.9297, lon: 72.8294, source: "estimate" },
    { id: "metro", name: "Metro Cinema", lat: 18.9433, lon: 72.8287, source: "estimate" },
  ],
  routes: [
    {
      id: "bom-fort-walls",
      title: "Inside the walls",
      intro: "Five stops in Fort, starting on a birthday. Ride each answer and watch for the pattern.",
      stops: [
        {
          answer: "stthomas",
          clue:
            "We begin with a birthday. On Christmas Day 1718 the island's British finally got their own place to pray inside the walls. Three centuries on, half the city says its name twice a day without knowing it.",
          hint: "The oldest Anglican church in the city, near Horniman Circle.",
          learn: "St Thomas Cathedral opened for worship on 25 December 1718. The road from its door ran out through a gate in the Fort's wall, and that gate took the church's name.",
          sources: [WIKI + "St._Thomas_Cathedral,_Mumbai"],
        },
        {
          answer: "churchgate",
          clue:
            "Follow the name out of the door. The gate is long gone, but the commuters who pour out of the terminus at the end of that road carry it every day.",
          hint: "The Western line's southern terminus.",
          learn: "Churchgate takes its name from the Fort's Church Gate, which was named after St Thomas Cathedral.",
          sources: [WIKI + "Churchgate"],
        },
        {
          answer: "flora",
          clue:
            "Now find where that gate actually stood. In 1864 a Roman goddess moved in on the spot. She was meant to carry the name of the governor who pulled the walls down, and since 1960 the square has honoured other people entirely.",
          hint: "The square was renamed for the martyrs of the Samyukta Maharashtra movement.",
          learn: "Flora Fountain, at Hutatma Chowk, was built in 1864 where the Church Gate stood. It was nearly named after Governor Bartle Frere.",
          sources: [WIKI + "Flora_Fountain"],
        },
        {
          answer: "kalaghoda",
          clue:
            "Next, a precinct named for something that left in 1965. A prince once sat here on a dark stone horse. The prince went to the zoo at Byculla, and since 2017 a horse has stood here alone.",
          hint: "Black horse, in Hindi.",
          learn: "Kala Ghoda is named after a black stone statue of Edward VII as Prince of Wales. It moved to Jijamata Udyan in 1965, and a riderless horse returned in 2017.",
          sources: [WIKI + "Kala_Ghoda"],
        },
        {
          answer: "gateway",
          clue:
            "Last gate of the day, and the only one built after the walls came down. A king stepped ashore at this bunder in December 1911, and in February 1948 the last British troops marched out through it the other way.",
          hint: "Apollo Bunder.",
          learn: "The Gateway of India, by George Wittet, opened on 4 December 1924. The last British troops passed through it on 28 February 1948.",
          sources: [WIKI + "Gateway_of_India"],
        },
      ],
      connect: {
        question: "Name the connect. What links today's five stops?",
        accept: ["fort", "gate", "rampart", "wall"],
        reveal: "The old Bombay Fort. Every stop marks one of its gates or what replaced them. The walls came down in the 1860s, but the neighbourhood is still called Fort.",
      },
    },
    {
      id: "bom-firsts",
      title: "Opening nights",
      intro: "Five stops from Kala Ghoda to Dalal Street.",
      stops: [
        {
          answer: "watsons",
          clue:
            "Our first stop came out of a foundry in Derby, England, in pieces, and was bolted together near Kala Ghoda in the late 1860s. In 1896 its rooms are said to have shown a marvel by two brothers from Lyon.",
          hint: "It's a crumbling mansion now. Then it carried its English owner's name.",
          learn: "Watson's Hotel, now Esplanade Mansion, has a cast-iron frame from the Phoenix Foundry in Derby. In 1896 it is said to have hosted India's first screening of the Lumière Cinématographe.",
          sources: [WIKI + "Esplanade_Mansion,_Mumbai"],
        },
        {
          answer: "taj",
          clue:
            "Quiz legend says a Parsi industrialist was turned away at your last stop's door and replied with something grander by the harbour. Historians call the snub a myth. The building that opened on 16 December 1903 is no myth.",
          hint: "It faces the Gateway.",
          learn: "The Taj Mahal Palace opened on 16 December 1903. Its Harbour Bar calls itself Mumbai's first licensed bar.",
          sources: [WIKI + "Taj_Mahal_Palace_Hotel", "https://www.tajhotels.com"],
        },
        {
          answer: "regal",
          clue:
            "Your last stop calls itself a palace. Ride to its royal-sounding neighbour at the head of the Causeway, which opened in 1933 with Laurel and Hardy and gave the city something no cinema here had offered: cold air.",
          hint: "Its name means fit for a king.",
          learn: "Regal Cinema opened in 1933, and the Limca Book of Records lists it as India's first air-conditioned theatre. Its architect, Charles Stevens, was the son of F.W. Stevens.",
          sources: [WIKI + "Regal_Cinema"],
        },
        {
          answer: "csmt",
          clue:
            "The Regal's architect had a more famous father. Ride to the father's Gothic masterpiece, named for a queen's golden jubilee, on the spot where the railway's story in this city began in 1853.",
          hint: "It used to be Victoria Terminus.",
          learn: "Chhatrapati Shivaji Maharaj Terminus, F.W. Stevens's Victoria Terminus, opened in 1888 and replaced the Bori Bunder station.",
          sources: [WIKI + "Chhatrapati_Shivaji_Maharaj_Terminus"],
        },
        {
          answer: "bse",
          clue:
            "From moving people to moving money. In the 1850s a handful of brokers met under a banyan tree outside the Town Hall. In 1875 a Jain financier known as the Cotton King organised them into a formal market for shares. Ride to the street that became their name.",
          hint: "Dalal means broker.",
          learn: "The Bombay Stock Exchange, organised in 1875 under Premchand Roychand, calls itself Asia's oldest stock exchange.",
          sources: [WIKI + "Bombay_Stock_Exchange"],
        },
      ],
      connect: {
        question: "Name the connect. What links today's five stops?",
        accept: ["first", "pioneer", "oldest", "earliest", "debut", "opening"],
        reveal: "Firsts: a first film show, a first licensed bar, a first air-conditioned cinema, the railway's first home in the city, and Asia's oldest exchange.",
      },
    },
  ],
  fallbackRoads: [
    { name: "Marine Drive", major: true, path: [[18.946, 72.8232], [18.94, 72.8228], [18.933, 72.8226], [18.9265, 72.8222]] },
    { name: "Maharshi Karve Road", path: [[18.944, 72.8262], [18.9354, 72.8262], [18.93, 72.8255], [18.925, 72.8262], [18.9215, 72.829]] },
    { name: "Veer Nariman Road", major: true, path: [[18.933, 72.8228], [18.9345, 72.8268], [18.9325, 72.8317], [18.9322, 72.8352]] },
    { name: "Mahatma Gandhi Road", major: true, path: [[18.9433, 72.8288], [18.938, 72.83], [18.9325, 72.8317], [18.929, 72.8312], [18.926, 72.8318], [18.9252, 72.8322]] },
    { name: "D.N. Road", major: true, path: [[18.9325, 72.8317], [18.9365, 72.8337], [18.9398, 72.835]] },
    { name: "Colaba Causeway", path: [[18.9252, 72.8322], [18.9226, 72.8316], [18.919, 72.83]] },
    { name: "Apollo Bunder", path: [[18.9252, 72.8322], [18.923, 72.8338], [18.9222, 72.8346]] },
    { name: "K. Dubash Marg", path: [[18.9282, 72.8312], [18.9285, 72.8335]] },
    { name: "Shahid Bhagat Singh Road", path: [[18.925, 72.833], [18.93, 72.8355], [18.938, 72.8365]] },
    { name: "Mahapalika Marg", path: [[18.9398, 72.8343], [18.9433, 72.8288]] },
  ],
  heckles: [
    "Arre bhidu, wrong building!",
    "Kya re, this is {place}. Chal, try again.",
    "Boss, meter chalu hai. Fifteen seconds extra.",
    "{place}? Nice try, wrong address.",
  ],
  cheers: ["Ekdum jhakaas! Connect!", "Kadak! Right on.", "Bole toh, correct!"],
  ranks: [
    { min: 1, title: "Quizmaster of Fort" },
    { min: 0.8, title: "Kala Ghoda Khiladi" },
    { min: 0.6, title: "Flora Fountain Regular" },
    { min: 0.4, title: "Churchgate Commuter" },
    { min: 0, title: "Tourist with a Map" },
  ],
};
