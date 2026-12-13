import { Navigate, useLocation } from 'react-router-dom'

/** Sends an old workspace address to its renamed module, keeping the rest of the path and the query. */
export function LegacyRedirect({ from, to }: { from: string; to: string }) {
  const { pathname, search } = useLocation()
  return <Navigate to={pathname.replace(`/workspace/${from}`, `/workspace/${to}`) + search} replace />
}
