// Test-only module hooks: the 3D viewer becomes a stub, and CSS imports become empty modules.
export async function resolve(specifier, context, next) {
  if (specifier === "opencities-engine") return { url: new URL("./engine.ts", import.meta.url).href, shortCircuit: true };
  if (specifier.endsWith(".css")) return { url: "data:text/javascript,export default {}", shortCircuit: true };
  return next(specifier, context);
}
