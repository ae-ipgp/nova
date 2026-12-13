import type { SheetDef } from '@shared/schema'

/* Structural subsets of the SpreadsheetApp types, so setup is testable with fakes. */
export interface RangeLike {
  getValues(): unknown[][]
  setValues(values: unknown[][]): unknown
  setFontWeight(weight: 'bold'): unknown
}
export interface SheetLike {
  getLastColumn(): number
  getRange(row: number, column: number, numRows: number, numColumns: number): RangeLike
  setFrozenRows(rows: number): void
  setName(name: string): unknown
}
export interface SpreadsheetLike {
  getSheetByName(name: string): SheetLike | null
  insertSheet(sheetName: string): SheetLike
}

export interface SetupResult {
  createdSheets: string[]
  renamedSheets: string[]
  addedColumns: Record<string, string[]>
}

/**
 * Idempotent schema "migration" for Sheets. Creates missing tabs and appends
 * missing header columns at the end. It NEVER deletes or reorders
 * columns; a tab listed in `renames` is renamed in place, so existing data is always preserved.
 */
export function ensureSheets(ss: SpreadsheetLike, defs: readonly SheetDef[], renames: Readonly<Record<string, string>> = {}): SetupResult {
  const result: SetupResult = { createdSheets: [], renamedSheets: [], addedColumns: {} }
  const oldNameOf = new Map(Object.entries(renames).map(([from, to]) => [to, from] as const))

  for (const def of defs) {
    let sheet = ss.getSheetByName(def.name)
    // A tab renamed by a release keeps its data: rename the old tab in place instead of creating an empty one.
    const old = !sheet && oldNameOf.has(def.name) ? ss.getSheetByName(oldNameOf.get(def.name)!) : null
    if (old) {
      old.setName(def.name)
      sheet = old
      result.renamedSheets.push(`${oldNameOf.get(def.name)} → ${def.name}`)
    }
    if (!sheet) {
      sheet = ss.insertSheet(def.name)
      result.createdSheets.push(def.name)
    }

    const lastCol = sheet.getLastColumn()
    const existing = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map((v) => String(v).trim()) : []
    const missing = def.columns.filter((c) => !existing.includes(c))

    if (missing.length) {
      const header = sheet.getRange(1, existing.length + 1, 1, missing.length)
      header.setValues([missing])
      header.setFontWeight('bold')
      result.addedColumns[def.name] = missing
    }
    sheet.setFrozenRows(1)
  }

  return result
}
