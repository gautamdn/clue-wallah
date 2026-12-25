// The small part of the OpenCities viewer this game uses. The viewer itself is vendored in vendor/opencities/engine (MIT)
// and aliased as "opencities-engine" in vite.config.ts, so this file is what the type check sees.
declare module "opencities-engine" {
  export type LatLon = [lat: number, lon: number];
  export type Landmark = { id: string; name: string; at?: LatLon; also?: string[] };
  export type Doing = { driving: boolean; hovering: boolean; high: boolean; diving: boolean };
  export type Person = {
    held: Set<string>;
    push(x: number, y: number): void;
    look(dx: number, dy: number): void;
    jump(): void;
    hover(): void;
    dive(on: boolean): void;
    use(way: "walk" | "coupe", paint: "red" | "blue" | "yellow" | "green" | "white" | "black", url: string): Promise<void>;
    watch(f: (d: Doing) => void): void;
    speed(): number;
  };
  export type CityView = {
    place: { id: string; name: string; walk?: { at: LatLon; facing?: number }; landmarks?: Landmark[] };
    explore(folder: string, avatar: string, at?: LatLon, facing?: number, stop?: Landmark): Promise<Person | null>;
    tour(stops: Landmark[], seen?: string[], aim?: string | null): void;
    fly(stop: Landmark): Promise<boolean>;
    restart(): void;
    reached(stops: Landmark[]): Landmark[];
    toward(at: LatLon): { meters: number; turn: number } | null;
    time(t: "sunrise" | "noon" | "afternoon" | "sunset" | "night"): void;
    leave(): void;
    remove(): void;
  };
  export type Options = {
    place: string;
    base?: string;
    label?: string;
    onReady?: (city: CityView) => void;
    onError?: (error: Error) => void;
    onStop?: (stop: Landmark) => boolean;
    onPick?: (picked: unknown, how: { tapped: boolean }) => void;
  };
  export function mountCity(target: string | HTMLElement, options: Options): () => void;
}
