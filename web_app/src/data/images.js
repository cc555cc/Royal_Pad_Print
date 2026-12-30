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

// Returns { blob, extension, previewUrl }. PNG stays PNG, so a see-through background is kept.
export async function prepareImage(file) {
  const fileUrl = URL.createObjectURL(file)
  try {
    const img = await loadImage(fileUrl)
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))

    const isPng = file.type === 'image/png'
    const context = canvas.getContext('2d')
    if (!isPng) {
      context.fillStyle = 'white' // JPEG can't be see-through
      context.fillRect(0, 0, canvas.width, canvas.height)
    }
    context.drawImage(img, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, isPng ? 'image/png' : 'image/jpeg', JPEG_QUALITY),
    )
    if (!blob) throw new Error("Couldn't open that picture. Try another one.")
    return { blob, extension: isPng ? 'png' : 'jpg', previewUrl: URL.createObjectURL(blob) }
  } finally {
    URL.revokeObjectURL(fileUrl)
  }
}
