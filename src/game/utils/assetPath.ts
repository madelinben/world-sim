/**
 * Get the correct asset path for both development and production (GitHub Pages)
 * In production, assets need to be prefixed with the basePath
 */
export function getAssetPath(path: string): string {
  // Remove leading slash if present
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;

  // Only add basePath when running on GitHub Pages (detected by hostname or pathname)
  if (typeof window !== 'undefined') {
    const isGitHubPages =
      window.location.hostname === 'madelinben.github.io' ||
      window.location.pathname.startsWith('/world-sim/');

    if (isGitHubPages) {
      return `/world-sim/${cleanPath}`;
    }
  }

  // In development or other environments, use normal path
  return `/${cleanPath}`;
}