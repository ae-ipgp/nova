import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { describe, expect, it } from 'vitest'
import { useFocusTrap } from '@/hooks/use-focus-trap'

function Sheet({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useFocusTrap(ref, onClose)
  return (
    <div ref={ref} role="dialog" aria-label="Lembaran">
      <button>Satu</button>
      <button>Dua</button>
    </div>
  )
}
function Page() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Buka</button>
      <button>Di luar</button>
      {open && <Sheet onClose={() => setOpen(false)} />}
    </>
  )
}

describe('useFocusTrap', () => {
  it('moves focus in, keeps Tab inside, closes on Escape and returns focus to the opener', async () => {
    const user = userEvent.setup()
    render(<Page />)
    await user.click(screen.getByRole('button', { name: 'Buka' }))
    expect(screen.getByRole('button', { name: 'Satu' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Dua' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Satu' })).toHaveFocus() // wrapped, never reached "Di luar"
    await user.tab({ shift: true })
    expect(screen.getByRole('button', { name: 'Dua' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Buka' })).toHaveFocus()
  })
})
