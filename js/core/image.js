/* Achica fotos antes de guardarlas, para que el menú pese poco. */
(function (root) {
  root.MR = root.MR || {};
  root.MR.compressImage = async function compressImage(file, max = 1000, quality = 0.75) {
    if (!file || !/^image\//.test(file.type)) throw new Error('Ese archivo no es una imagen.');
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext('2d');
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', quality);
    } catch (e) {
      throw new Error('No se pudo leer la imagen. Prueba con una foto JPG o PNG.');
    } finally {
      URL.revokeObjectURL(url);
    }
  };
})(self);
