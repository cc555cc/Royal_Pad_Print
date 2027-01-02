// Phone photos are big (often 3–8 MB). Before uploading, the picture is shrunk so its
// longest side is at most MAX_SIDE pixels, so it stays under the storage bucket's size limit.
const MAX_SIDE = 1000
const JPEG_QUALITY = 0.85

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img) // the browser also turns sideways photos the right way up
    img.onerror = () => reject(new Error("Couldn't open that picture. Try another one."))
    img.src = url
  })
}

function makeGray(context, width, height){
  const pixel = context.getImageData(0, 0, width, height);
  const d = pixel.data // 4 numbers per pixels
  for(let i = 0; i < d.length; i+=4){
    const gray = 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2]
    d[i] = gray
    d[i+1] = gray
    d[i+2] = gray
  }
  context.putImageData(pixel, 0, 0)
}

// Returns { blob, extension, previewUrl }. PNG stays PNG, so a see-through background is kept.
export async function prepareImage(file, crop = { x: 0, y: 0, width: 100, height: 100 }) {
  const fileUrl = URL.createObjectURL(file)
  try {
    const img = await loadImage(fileUrl)
    const left = (crop.x / 100) * img.naturalWidth
    const top = (crop.y / 100) * img.naturalHeight
    const width = (crop.width / 100) * img.naturalWidth
    const height = (crop.height / 100) * img.naturalHeight

const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
const canvas = document.createElement('canvas')
canvas.width = Math.max(1, Math.round(width * scale))
canvas.height = Math.max(1, Math.round(height * scale))

    const isPng = file.type === 'image/png'
    const context = canvas.getContext('2d')
    if (!isPng) {
      context.fillStyle = 'white' // JPEG can't be see-through
      context.fillRect(0, 0, canvas.width, canvas.height)
    }
    context.drawImage(img, left, top, width, height, 0, 0, canvas.width, canvas.height)

    makeGray(context, canvas.width, canvas.height)

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, isPng ? 'image/png' : 'image/jpeg', JPEG_QUALITY),
    )
    if (!blob) throw new Error("Couldn't open that picture. Try another one.")
    return { blob, extension: isPng ? 'png' : 'jpg', previewUrl: URL.createObjectURL(blob) }
  } finally {
    URL.revokeObjectURL(fileUrl)
  }
}
