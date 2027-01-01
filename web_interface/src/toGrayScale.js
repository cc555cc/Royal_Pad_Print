export async function toGrayscale(file){
  const url = URL.createObjectURL(file);
  try{
    const img = new Image();
    img.src = url;
    await img.decode();

    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = d[i+1] = d[i+2] = 0.299 * d[i] + 0.587 * d[i+1] + 0.114 * d[i+2];
    }

    ctx.putImageData(pixels, 0, 0);

    const isJpeg = file.type === 'image/jpeg';
    const type = isJpeg ? 'image/jpeg' : 'image/png';
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.9));
    if(!blob) throw new Error('Failed to convert to grayscale');
    return new File([blob], isJpeg ? 'logo.jpg' : 'logo.png', {type: type});
  } finally {
    URL.revokeObjectURL(url);
  }

}