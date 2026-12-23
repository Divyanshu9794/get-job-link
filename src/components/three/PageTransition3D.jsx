/**
 * Fast, non-blocking spatial depth transition wrapper for route navigation.
 * Preserves browser back/forward behavior and never blocks interaction or SEO.
 */
export default function PageTransition3D({ routeKey, children }) {
  return (
    <div key={routeKey} className="gjl-page-enter">
      {children}
    </div>
  );
}
