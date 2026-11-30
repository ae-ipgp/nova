import type { CSSProperties } from 'react'

/**
 * Splits a heading into words that rise and un-blur one after another (55 ms apart). Screen readers and
 * search get the whole text once (visually hidden); the animated words are decorative. Still under reduced motion.
 */
export function Words({ text, from = 0 }: { text: string; from?: number }) {
  const words = text.split(/\s+/).filter(Boolean)
  return (
    <>
      <span className="sr-only">{text}</span>
      <span className="words" aria-hidden="true">
        {words.map((w, i) => (
          <span key={`${w}-${i}`}>
            <span className="w" style={{ '--i': from + i } as CSSProperties}>{w}</span>
            {i < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </span>
    </>
  )
}
