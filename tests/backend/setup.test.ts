import { describe, expect, it } from 'vitest'
import { SHEETS, type SheetDef } from '@shared/schema'
import { ensureSheets, type RangeLike, type SheetLike, type SpreadsheetLike } from '../../backend/src/setup'

class FakeSheet implements SheetLike {
  cells: unknown[][] = [[]]
  frozen = 0
  getLastColumn() {
    return this.cells[0].length
  }
  getRange(row: number, column: number, _numRows: number, numColumns: number): RangeLike {
    return {
      getValues: () => [this.cells[row - 1].slice(column - 1, column - 1 + numColumns)],
      setValues: (values) => {
        values[0].forEach((v, i) => (this.cells[row - 1][column - 1 + i] = v))
      },
      setFontWeight: () => undefined,
    }
  }
  setFrozenRows(rows: number) {
    this.frozen = rows
  }
  name = ''
  rename?: (from: string, to: string) => void
  setName(name: string) {
    this.rename?.(this.name, name)
    this.name = name
  }
  header() {
    return this.cells[0]
  }
}

class FakeSpreadsheet implements SpreadsheetLike {
  sheets = new Map<string, FakeSheet>()
  getSheetByName(name: string) {
    return this.sheets.get(name) ?? null
  }
  insertSheet(name: string) {
    const s = new FakeSheet()
    s.name = name
    s.rename = (from, to) => (this.sheets.delete(from), this.sheets.set(to, s))
    this.sheets.set(name, s)
    return s
  }
}

const defs: SheetDef[] = [
  { name: 'a', workbook: 'data', columns: ['id', 'x'] },
  { name: 'b', workbook: 'data', columns: ['id', 'y', 'z'] },
]

describe('ensureSheets', () => {
  it('creates missing tabs with bold, frozen header rows', () => {
    const ss = new FakeSpreadsheet()
    const result = ensureSheets(ss, defs)
    expect(result.createdSheets).toEqual(['a', 'b'])
    expect(ss.sheets.get('b')!.header()).toEqual(['id', 'y', 'z'])
    expect(ss.sheets.get('a')!.frozen).toBe(1)
  })

  it('is idempotent', () => {
    const ss = new FakeSpreadsheet()
    ensureSheets(ss, defs)
    const second = ensureSheets(ss, defs)
    expect(second).toEqual({ createdSheets: [], renamedSheets: [], addedColumns: {} })
  })

  it('appends new columns without moving or removing existing ones', () => {
    const ss = new FakeSpreadsheet()
    const sheet = ss.insertSheet('a')
    sheet.cells[0] = ['x', 'manual_note', 'id'] // reordered + an extra column added by hand
    const result = ensureSheets(ss, [{ name: 'a', workbook: 'data', columns: ['id', 'x', 'new_col'] }])
    expect(result.addedColumns).toEqual({ a: ['new_col'] })
    expect(sheet.header()).toEqual(['x', 'manual_note', 'id', 'new_col'])
  })

  it('creates every tab in the real schema', () => {
    const ss = new FakeSpreadsheet()
    ensureSheets(ss, SHEETS)
    expect([...ss.sheets.keys()]).toEqual(SHEETS.map((s) => s.name))
  })
})

describe('renamed tabs and permission keys (v9)', () => {
  it('renames an old tab in place, keeping its rows, and creates nothing in its place', () => {
    const ss = new FakeSpreadsheet()
    const old = ss.insertSheet('notices')
    old.cells = [['id', 'subject'], ['1', 'Notis lama']]
    const r = ensureSheets(ss, [{ name: 'hebahan_notis', workbook: 'data', columns: ['id', 'subject', 'body'] }], { notices: 'hebahan_notis' })
    expect(r.renamedSheets).toEqual(['notices → hebahan_notis'])
    expect(r.createdSheets).toEqual([])
    expect(ss.getSheetByName('notices')).toBeNull()
    expect(ss.getSheetByName('hebahan_notis')!.cells[1]).toEqual(['1', 'Notis lama'])
    expect(ss.getSheetByName('hebahan_notis')!.header()).toEqual(['id', 'subject', 'body'])
    expect(ensureSheets(ss, [{ name: 'hebahan_notis', workbook: 'data', columns: ['id', 'subject', 'body'] }], { notices: 'hebahan_notis' }).renamedSheets).toEqual([])
  })
  it('migrates stored permission keys and still honours old ones before the migration runs', async () => {
    const { Gateway, SUAK } = await import('./harness')
    const { migrateData } = await import('../../backend/src/migrate')
    const { TableStore } = await import('../../backend/src/store')
    const gw = Gateway.withSuak()
    const ali = gw.member('ali', ['member'])
    gw.ok('auth.me', {}, ali)
    const pid = gw.rows('profiles').find((p) => p.email === 'ali@moe-dl.edu.my')!.id
    const store = new TableStore(gw.io)
    store.insert('profile_areas', { id: 'pa1', profile_id: pid, area: 'nome.send', granted_by: SUAK.id, granted_at: '2026-01-01T00:00:00Z' })
    expect(gw.ok('auth.me', {}, ali).areas).toContain('hebahan.send')
    expect(migrateData(new TableStore(gw.io))).toEqual({ areas: 1 })
    expect(gw.rows('profile_areas').find((r) => r.id === 'pa1')!.area).toBe('hebahan.send')
    expect(migrateData(new TableStore(gw.io))).toEqual({ areas: 0 })
  })
})
