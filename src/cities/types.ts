// Everything a city needs. The engine knows nothing about any one city.

export interface Place {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** Where the coordinate came from, so anyone can re-check it. */
  source: string;
  /** Check-in distance in metres for big sites like stadiums and parks. Default 35. */
  radius?: number;
}

export interface Stop {
  /** id of the Place that answers this clue. */
  answer: string;
  /** The quizmaster's clue. Lateral, fair, and never the place's name. */
  clue: string;
  /** Lifeline one: a nudge that costs time. */
  hint: string;
  /** One true, specific thing the player learns at the stop. */
  learn: string;
  /** Sources for the clue and the learn line. */
  sources: string[];
}

export interface Route {
  id: string;
  title: string;
  /** One line from the quizmaster before the first clue. */
  intro: string;
  /** Where the vehicle starts, if not the city's default. Keep it clear of every place. */
  start?: Start;
  stops: Stop[];
  connect: {
    question: string;
    /** Words or stems; an answer counts if it contains any of them. */
    accept: string[];
    reveal: string;
  };
}

export interface Start {
  lat: number;
  lon: number;
  /** Compass heading in degrees the auto faces at the start. */
  heading?: number;
  /** Shown on the start screen, e.g. "Majestic bus stand". */
  label: string;
}

export interface Road {
  name: string;
  /** [lat, lon] pairs. */
  path: [number, number][];
  major?: boolean;
}

export interface RankTitle {
  /** Share of the best possible score, 0 to 1. */
  min: number;
  title: string;
}

export interface City {
  id: string;
  name: string;
  /** Short name for the share card. */
  short: string;
  /** "live" plays daily; "preview" opens only from its link. */
  status: "live" | "preview";
  /** First ride number 1 is on this local date (YYYY-MM-DD). */
  launch: string;
  bounds: { south: number; west: number; north: number; east: number };
  /** Where every ride begins: a real way into the city, like a bus stand or station. */
  start: Start;
  vehicle: "auto" | "cycle";
  places: Place[];
  routes: Route[];
  /** Hand-traced main roads, drawn only when map tiles can't load. */
  fallbackRoads: Road[];
  heckles: string[];
  cheers: string[];
  ranks: RankTitle[];
}
