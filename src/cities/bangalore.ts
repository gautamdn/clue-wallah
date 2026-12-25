import type { City } from "./types.ts";

// Coordinates: Wikipedia infoboxes where they exist; other sources are named. "estimate" means
// nobody has checked it on a map yet. Clues are original; each fact has a source on its stop.
const WIKI = "https://en.wikipedia.org/wiki/";

export const bangalore: City = {
  id: "bengaluru",
  name: "Bengaluru",
  short: "BLR",
  status: "live",
  launch: "2026-12-25",
  bounds: { south: 12.944, west: 77.566, north: 13.004, east: 77.626 },
  start: { lat: 12.9665, lon: 77.5878 },
  vehicle: "auto",
  places: [
    { id: "vidhana", name: "Vidhana Soudha", lat: 12.9796, lon: 77.5906, source: WIKI + "Vidhana_Soudha" },
    { id: "attara", name: "Attara Kacheri", lat: 12.97806, lon: 77.5925, source: "https://aroundus.com/p/7996873-attara-kacheri" },
    { id: "library", name: "State Central Library", lat: 12.974517, lon: 77.590673, source: "https://wanderlog.com/place/details/574392" },
    { id: "cubbon", name: "Cubbon Park", lat: 12.975, lon: 77.59333, source: WIKI + "Cubbon_Park" },
    { id: "govmuseum", name: "Government Museum", lat: 12.9747, lon: 77.5958, source: WIKI + "Government_Museum,_Bengaluru" },
    { id: "kanteerava", name: "Kanteerava Stadium", lat: 12.9697, lon: 77.5934, source: WIKI + "Sree_Kanteerava_Stadium" },
    { id: "chinnaswamy", name: "Chinnaswamy Stadium", lat: 12.978822, lon: 77.599593, source: "https://tripomatic.com/en/places/d2oQoA02rlaSaYV-" },
    { id: "stmarks", name: "St Mark's Cathedral", lat: 12.9760281, lon: 77.6001531, source: WIKI + "St._Mark%27s_Cathedral,_Bengaluru" },
    { id: "koshys", name: "Koshy's", lat: 12.9768, lon: 77.6016, source: WIKI + "Koshy%27s" },
    { id: "brigade", name: "Brigade Road", lat: 12.970668, lon: 77.606761, source: "https://www.findlatitudeandlongitude.com" },
    { id: "mayo", name: "Mayo Hall", lat: 12.9741144, lon: 77.6107033, source: "https://tripomatic.com/en/places/s0NbMyDmUpfPQufm" },
    { id: "trinity", name: "Holy Trinity Church", lat: 12.972118, lon: 77.620622, source: WIKI + "Holy_Trinity_Church,_Bengaluru" },
    { id: "ulsoor", name: "Ulsoor Lake", lat: 12.981472, lon: 77.6192139, source: WIKI + "Ulsoor_Lake" },
    { id: "commercial", name: "Commercial Street", lat: 12.9821663, lon: 77.6083553, source: WIKI + "Commercial_Street,_Bengaluru" },
    { id: "russell", name: "Russell Market", lat: 12.98496, lon: 77.6059, source: "https://aroundus.com/p/7810111-russell-market" },
    { id: "stmarys", name: "St Mary's Basilica", lat: 12.984312, lon: 77.604562, source: "https://gcatholic.org/churches/asia/1046.htm" },
    { id: "rajbhavan", name: "Raj Bhavan", lat: 12.982257, lon: 77.59136, source: WIKI + "Lok_Bhavan,_Bengaluru" },
    { id: "palace", name: "Bangalore Palace", lat: 12.9987, lon: 77.592, source: WIKI + "Bengaluru_Palace" },
    { id: "freedom", name: "Freedom Park", lat: 12.9772722, lon: 77.5818444, source: WIKI + "Freedom_Park,_Bengaluru" },
    { id: "majestic", name: "Majestic Bus Station", lat: 12.97679, lon: 77.5726, source: WIKI + "Kempegowda_Bus_Station" },
    { id: "krmarket", name: "K.R. Market", lat: 12.9647, lon: 77.5775, source: "estimate" },
    { id: "fort", name: "Bangalore Fort", lat: 12.962875, lon: 77.575956, source: WIKI + "Bangalore_Fort" },
    { id: "tipu", name: "Tipu Sultan's Summer Palace", lat: 12.9594944, lon: 77.5735722, source: WIKI + "Tipu_Sultan%27s_Summer_Palace" },
    { id: "glasshouse", name: "Lalbagh Glass House", lat: 12.9494158, lon: 77.5846805, source: "https://audiala.com" },
  ],
  routes: [
    {
      id: "blr-behind-bars",
      title: "Behind bars",
      intro: "Four stops in the old heart of the city. Crack each clue, ride there, and keep an eye out for what ties them together.",
      stops: [
        {
          answer: "freedom",
          clue:
            "We begin behind bars. In 1942 a young Quit India protester was locked up on this ground, and fourteen years later he gave the state its grandest building. The cells are long empty, the gallows still stand, and part of it is now the city's official place to protest.",
          hint: "Its new name is the opposite of what the place used to take away.",
          learn:
            "Freedom Park was Bengaluru's Central Jail from 1867 until about 2000. The gallows still stand, the last hanging here was in 1968, and Vajpayee and Advani were held here during the Emergency.",
          sources: [WIKI + "Freedom_Park,_Bengaluru"],
        },
        {
          answer: "vidhana",
          clue:
            "Your 1942 inmate became Chief Minister and answered the red colonial offices across the road with granite. Some of the men who built it came from places like your last stop and walked out free when the job was done. Four Kannada words over the entrance say whose work government really is.",
          hint: "Ride to the seat of Karnataka's legislature.",
          learn:
            "Vidhana Soudha went up between 1952 and 1956 under Kengal Hanumanthaiah. Over the entrance: 'Sarkarada kelasa devara kelasa', government work is God's work. In 1957 the state planned to replace it with 'Satyameva Jayate', and never did.",
          sources: [WIKI + "Vidhana_Soudha"],
        },
        {
          answer: "govmuseum",
          clue:
            "Now a red building at the edge of the park, by the same engineer who drew those colonial offices. Its collection was founded in 1865 and spent its first years housed in a jail. Locals once called it the tamasha house.",
          hint: "On Kasturba Road: one of the oldest museums in India.",
          learn:
            "The Government Museum ran out of the Cantonment jail until its own building went up in 1877. Its treasure is the Halmidi inscription, the oldest known writing in Kannada, from about 450 CE.",
          sources: [WIKI + "Government_Museum,_Bengaluru"],
        },
        {
          answer: "mayo",
          clue:
            "Finish near MG Road at a hall of Tuscan columns, paid for largely by public donations in 1883. It honours a viceroy with a grim record: in 1872 a convict at the Andamans penal settlement made him the only Governor-General of India killed in office.",
          hint: "He shares his title with a county in the west of Ireland.",
          learn:
            "Mayo Hall honours Lord Mayo, stabbed at Port Blair by the convict Sher Ali Afridi on 8 February 1872. Upstairs is the Kempegowda Museum, about the city's founder.",
          sources: ["https://tripomatic.com/en/places/s0NbMyDmUpfPQufm"],
        },
      ],
      connect: {
        question: "Name the connect. What links all four stops?",
        accept: ["jail", "prison", "convict", "inmate", "captiv", "incarcerat", "behind bars", "gaol", "penal", "imprison", "lock up", "locked up"],
        reveal:
          "Jails and prisoners. A jail turned into a park, a legislature built partly by prisoners, a museum that began life in a jail, and a hall for a viceroy killed by a convict.",
      },
    },
    {
      id: "blr-royal-names",
      title: "Hidden royals",
      intro: "Four stops from the flower market to the High Court. Every name on today's ride is hiding something.",
      stops: [
        {
          answer: "krmarket",
          clue:
            "Start where Bengaluru buys its jasmine before sunrise. The ground was a lake called Siddikatte, then a battlefield as Cornwallis closed in on the fort next door in 1791. The market hall that rose in the 1920s took its plan from Calcutta and its name from a Maharaja.",
          hint: "Most people say City Market, or two initials and the word Market.",
          learn:
            "K.R. Market, the Krishna Rajendra Market, stands on the old Siddikatte lake. Its designer, Lakshminarasappa, modelled it on Calcutta's Sir Stuart Hogg Market, and it is one of Asia's biggest flower markets.",
          sources: [WIKI + "Krishna_Rajendra_Market", "https://www.thenewsminute.com"],
        },
        {
          answer: "kanteerava",
          clue:
            "From one lost lake to another. Sampangi Lake was drained in 1937, once pipes from Hesaraghatta made it unnecessary. By 1946 a stadium stood on its bed, named for a crown prince of the same royal house as your last stop's namesake.",
          hint: "Bengaluru FC plays its home games here.",
          learn:
            "Sree Kanteerava Stadium sits on the bed of Sampangi Lake and is named after Yuvaraja Kanteerava Narasimharaja Wadiyar. It opened in 1946.",
          sources: [WIKI + "Sree_Kanteerava_Stadium"],
        },
        {
          answer: "cubbon",
          clue:
            "Ride to a green with three names. It opened in 1870 under one commissioner's name and took a second commissioner's in 1873. In 1927 it was officially renamed after a Maharaja for a silver jubilee. Everyone still uses the second.",
          hint: "The second commissioner's first name was Mark.",
          learn:
            "Cubbon Park was Meade's Park in 1870, Cubbon Park from 1873, and has officially been Sri Chamarajendra Park since 1927. Almost nobody calls it that.",
          sources: [WIKI + "Cubbon_Park"],
        },
        {
          answer: "attara",
          clue:
            "At the park's north edge stands a red building whose name is a number. A Maharaja set up that many departments after an embassy to the Mughal court in 1699. The government left for the granite building opposite in 1956, and the judges moved in.",
          hint: "Its name means 'eighteen offices'.",
          learn:
            "Attara Kacheri was built in 1864 to 1868 to Richard Sankey's design and now houses the Karnataka High Court. When the state planned to pull it down, the case against that was heard inside the building, and the plan was dropped in 1985.",
          sources: [WIKI + "Attara_Kacheri"],
        },
      ],
      connect: {
        question: "Name the connect. Whose names are hiding in all four stops?",
        accept: ["wadiyar", "wodeyar", "wadeyar", "wodiyar", "odeyar", "mysore", "maharaja", "royal", "dynasty"],
        reveal:
          "The Wadiyars of Mysore. Krishna Rajendra, Kanteerava, Chamarajendra, and Chikka Devaraja's eighteen departments all belong to the same royal family.",
      },
    },
    {
      id: "blr-twins",
      title: "Far from home",
      intro: "A long ride today, from the palace in the north to Lalbagh in the south. Each stop has a famous relative somewhere else.",
      start: { lat: 12.99, lon: 77.5935 },
      stops: [
        {
          answer: "palace",
          clue:
            "Begin at a royal home finished in the 1870s for a Maharaja, on land once owned by a school principal called John Garrett. Its turrets and battlements pay Tudor tribute to an English monarch's castle beside the Thames.",
          hint: "Think Windsor, in Bengaluru.",
          learn:
            "Bangalore Palace was built in the 1870s for Chamarajendra Wadiyar X. Its Tudor Revival design is based on Windsor Castle, and its 454 acres once belonged to John Garrett.",
          sources: [WIKI + "Bengaluru_Palace"],
        },
        {
          answer: "stmarks",
          clue:
            "Ride to the church at the head of MG Road whose dome follows the lines of Wren's cathedral in London. It burned in 1923, fell in again in 1924 just as the repairs were ending, and was rebuilt by 1927.",
          hint: "It shares a name with the road beside it and with one of the four evangelists.",
          learn:
            "St Mark's Cathedral was built in 1808 to 1812 in English Baroque, on the lines of St Paul's in London. A church historian in the 1800s reportedly called it 'the ugliest ever constructed'.",
          sources: [WIKI + "St._Mark%27s_Cathedral,_Bengaluru"],
        },
        {
          answer: "krmarket",
          clue:
            "Next, the flower market. Its designer, Lakshminarasappa, took his plan from a Calcutta market named after Sir Stuart Hogg, and right beside it is a Sultan's summer palace built of teak.",
          hint: "Two initials and the word Market.",
          learn:
            "The K.R. Market hall takes its plan from Calcutta's Sir Stuart Hogg Market. Before the market, the site was Siddikatte lake, and in 1791 it was a battlefield.",
          sources: [WIKI + "Krishna_Rajendra_Market"],
        },
        {
          answer: "glasshouse",
          clue:
            "Finish under a roof you can see through, in Hyder Ali's garden. In 1889 a prince laid the stone for a conservatory built on the lines of the giant iron-framed hall of London's 1851 Exhibition. Its flower shows bring the whole city out.",
          hint: "The centrepiece of Lalbagh.",
          learn:
            "Lalbagh was begun by Hyder Ali in 1760 and finished by Tipu Sultan. Its Glass House follows the Crystal Palace, and the rock in the garden is about 3,000 million years old.",
          sources: ["https://audiala.com", WIKI + "Lal_Bagh"],
        },
      ],
      connect: {
        question: "Name the connect. What do all four stops have in common?",
        accept: ["copy", "copies", "copied", "replica", "model", "imitat", "inspired", "based on", "lookalike", "look alike", "clone", "tribute", "duplicate", "borrow", "twin", "double", "version of"],
        reveal:
          "Copies. Windsor Castle, St Paul's Cathedral, Calcutta's Hogg Market and the Crystal Palace each have a Bengaluru twin.",
      },
    },
  ],
  // Approximate main roads for when map tiles can't load. Not for navigation.
  fallbackRoads: [
    { name: "MG Road", major: true, path: [[12.9758, 77.6], [12.9752, 77.607], [12.9741, 77.612], [12.9728, 77.619]] },
    { name: "Kasturba Road", major: true, path: [[12.9759, 77.5996], [12.9737, 77.5965], [12.97, 77.5935], [12.9668, 77.588]] },
    { name: "Ambedkar Veedhi", path: [[12.9788, 77.588], [12.979, 77.593], [12.9785, 77.5975]] },
    { name: "Raj Bhavan Road", path: [[12.979, 77.5905], [12.9822, 77.591], [12.986, 77.589]] },
    { name: "Nrupathunga Road", path: [[12.9745, 77.5865], [12.9668, 77.5878]] },
    { name: "K.G. Road", major: true, path: [[12.977, 77.5735], [12.9755, 77.58], [12.9745, 77.5865]] },
    { name: "Seshadri Road", path: [[12.979, 77.574], [12.9778, 77.58], [12.9768, 77.586]] },
    { name: "Avenue Road", path: [[12.972, 77.577], [12.9647, 77.5775]] },
    { name: "K.R. Road", major: true, path: [[12.9647, 77.5775], [12.956, 77.577], [12.9505, 77.578]] },
    { name: "J.C. Road", path: [[12.9668, 77.588], [12.962, 77.583], [12.96, 77.579]] },
    { name: "Brigade Road", path: [[12.9752, 77.607], [12.969, 77.6068]] },
    { name: "St Mark's Road", path: [[12.9758, 77.6005], [12.97, 77.601]] },
    { name: "Residency Road", path: [[12.9728, 77.6], [12.972, 77.61]] },
    { name: "Queen's Road", path: [[12.979, 77.6005], [12.985, 77.599], [12.99, 77.5965]] },
    { name: "Infantry Road", path: [[12.9835, 77.596], [12.9825, 77.606]] },
    { name: "Commercial Street", path: [[12.983, 77.606], [12.9815, 77.611]] },
    { name: "Bellary Road", major: true, path: [[12.986, 77.589], [12.999, 77.588], [13.004, 77.588]] },
    { name: "Lalbagh Road", path: [[12.9668, 77.588], [12.958, 77.587], [12.9505, 77.5855]] },
  ],
  heckles: [
    "Wrong stop, guru. Meter is still running.",
    "Illa saar, not this one. Swalpa adjust maadi.",
    "Ayyo! {place}? Lovely building. Wrong answer.",
    "Full detour, boss. Fifteen seconds extra.",
    "{place}, no? Think again, I'll wait. Meter won't.",
  ],
  cheers: ["Sakkath! Connect!", "Bombat! Right on.", "Super, guru!"],
  ranks: [
    { min: 1, title: "Namma Quizmaster" },
    { min: 0.8, title: "MG Road Maestro" },
    { min: 0.6, title: "Cubbon Park Regular" },
    { min: 0.4, title: "Majestic Commuter" },
    { min: 0, title: "Still at Silk Board" },
  ],
};
