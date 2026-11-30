import qrcode from 'qrcode-generator'

/** SVG markup for a QR code (made in the browser; nothing is sent anywhere). Uses theme colours via currentColor. */
export function qrSvg(text: string, cellSize = 4): string {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  return qr.createSvgTag({ cellSize, margin: 0, scalable: true }).replace(/fill="black"/g, 'fill="currentColor"').replace(/fill="white"/g, 'fill="none"')
}
