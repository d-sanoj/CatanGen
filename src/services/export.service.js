/**
 * Turns an SVG element into a downloadable PNG, entirely in the browser.
 */

/** Some browsers never answer for a large SVG image, so give up after a while and say so. */
const LOAD_TIMEOUT_MS = 15000;

const loadImage = (url) => new Promise((resolve, reject) => {
  const image = new Image();
  const timer = setTimeout(() => reject(new Error('Rendering the board image took too long')), LOAD_TIMEOUT_MS);
  image.onload = () => { clearTimeout(timer); resolve(image); };
  image.onerror = () => { clearTimeout(timer); reject(new Error('Could not render the board image')); };
  image.src = url;
});

const dataUrls = new Map();

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('Could not read the board art'));
  reader.readAsDataURL(blob);
});

/** An SVG drawn as an image can't load files, so painted art is embedded first. */
export async function inlineImages(svg) {
  await Promise.all([...svg.querySelectorAll('image')].map(async (image) => {
    const href = image.getAttribute('href');
    if (!href || href.startsWith('data:')) return;
    const url = new URL(href, document.baseURI).href;
    if (!dataUrls.has(url)) {
      dataUrls.set(url, fetch(url).then((response) => {
        if (!response.ok) throw new Error('Could not load the board art');
        return response.blob();
      }).then(blobToDataUrl));
    }
    try {
      image.setAttribute('href', await dataUrls.get(url));
    } catch (error) {
      dataUrls.delete(url);
      throw error;
    }
  }));
}

export async function svgToPngBlob(svg, { scale = 2, background = null } = {}) {
  const { width, height } = svg.viewBox.baseVal;
  const pixelWidth = Math.round(width * scale);
  const pixelHeight = Math.round(height * scale);
  const clone = svg.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(pixelWidth));
  clone.setAttribute('height', String(pixelHeight));
  await inlineImages(clone);

  const markup = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const context = canvas.getContext('2d');
    if (background) {
      context.fillStyle = background;
      context.fillRect(0, 0, pixelWidth, pixelHeight);
    }
    context.drawImage(image, 0, 0, pixelWidth, pixelHeight);
    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed'))), 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Copies text, falling back to a hidden textarea on older browsers. */
export async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = Object.assign(document.createElement('textarea'), { value: text });
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  if (!ok) throw new Error('Copy failed');
}
