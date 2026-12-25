// Stands in for the WebGL scene in the headless UI test, which has no GPU.
export class Scene3D {
  view: "ride" | "map" = "ride";
  warmUp(): void {}
  update(): void {}
  bump(): void {}
}
