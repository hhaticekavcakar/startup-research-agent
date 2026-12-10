// Node module hooks that let scripts import our server-side TypeScript files
// without extra dependencies (Node 22.18+/24 strips TypeScript types natively).
//  - "server-only" → empty module (it only matters inside Next.js builds)
//  - relative imports without an extension → try ".ts" / "/index.ts"
// Usage: register("./ts-hooks.mjs", import.meta.url) before importing .ts files.

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "server-only") {
    return { url: "data:text/javascript,export {}", shortCircuit: true };
  }
  const isRelative = specifier.startsWith("./") || specifier.startsWith("../");
  if (isRelative && !/\.[cm]?[jt]s$/.test(specifier)) {
    for (const candidate of [`${specifier}.ts`, `${specifier}/index.ts`]) {
      try {
        return await nextResolve(candidate, context);
      } catch {
        // try the next candidate
      }
    }
  }
  return nextResolve(specifier, context);
}
