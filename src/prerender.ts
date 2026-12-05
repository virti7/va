/**
 * Extra URLs to prerender at build time, for dynamic routes whose pages are not linked
 * from any other page (linked pages are found automatically), e.g. ["/blog/my-first-post"].
 *
 * Runs during the build in Node: no browser APIs, and use `env` instead of import.meta.env.
 * Example with Supabase:
 *   const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY);
 *   const { data } = await supabase.from("posts").select("slug");
 *   return (data ?? []).map((post) => "/blog/" + post.slug);
 */
export async function getPrerenderPaths({ env }: { env: Record<string, string> }): Promise<string[]> {
  void env;
  return [];
}