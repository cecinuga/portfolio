interface StateLineProps {
  loading?: boolean
  error?: string | null
  loadingText?: string
}

/** Loading/error line for async content, printed on a small tube. */
export function StateLine({
  loading,
  error,
  loadingText = 'Fetching data…',
}: StateLineProps) {
  if (loading) return <p className="state-line">{loadingText}</p>
  if (error) return <p className="state-line state-line--error">{`Error: ${error}`}</p>
  return null
}
