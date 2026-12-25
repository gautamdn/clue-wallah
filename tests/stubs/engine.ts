// A stand-in for the OpenCities viewer, for tests that run without WebGL.
type LatLon = [number, number];
type Landmark = { id: string; name: string; at?: LatLon };
export const stub = { arrive: false, ways: [] as string[], flights: 0, mounted: 0, removed: 0 };
export function mountCity(_el: HTMLElement, o: { onReady?: (c: unknown) => void }) {
  stub.mounted++;
  const person = {
    held: new Set<string>(), push() {}, look() {}, jump() {}, hover() {}, dive() {}, speed: () => 0,
    watch(f: (d: { driving: boolean }) => void) { f({ driving: false }); },
    async use(way: string) { stub.ways.push(way); },
  };
  const city = {
    place: { id: "stub", name: "Stub", landmarks: [] as Landmark[] },
    async explore() { return person; },
    tour() {}, restart() {}, time() {}, leave() {},
    async fly() { stub.flights++; stub.arrive = true; return true; },
    reached(stops: Landmark[]) { if (!stub.arrive) return []; stub.arrive = false; return stops; },
    toward() { return { meters: 1234, turn: 45 }; },
    remove() {},
  };
  setTimeout(() => o.onReady?.(city), 0);
  return () => { stub.removed++; };
}
