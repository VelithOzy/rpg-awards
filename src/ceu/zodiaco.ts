/** Os doze signos em traço, num quadro de 24x24, de Áries a Peixes. Vão no anel da carta celeste. */
const SIGNOS = [
  'M12 21V9C12 5 9.5 3 7 3C4.5 3 3.5 5 3.5 6.8C3.5 8.4 4.6 9.6 6 9.6M12 9C12 5 14.5 3 17 3C19.5 3 20.5 5 20.5 6.8C20.5 8.4 19.4 9.6 18 9.6',
  'M5 3C6 7 8.5 8.8 12 8.8C15.5 8.8 18 7 19 3M12 8.8A6.1 6.1 0 1 0 12 21A6.1 6.1 0 1 0 12 8.8',
  'M4 3.5C8.5 6 15.5 6 20 3.5M4 20.5C8.5 18 15.5 18 20 20.5M8.5 5V19M15.5 5V19',
  'M20.5 8C17 4.2 8 3.6 4.6 7.4M3.5 16C7 19.8 16 20.4 19.4 16.6M7 6.2A2.9 2.9 0 1 0 7 12A2.9 2.9 0 1 0 7 6.2M17 12A2.9 2.9 0 1 0 17 17.8A2.9 2.9 0 1 0 17 12',
  'M6.6 11.4A2.9 2.9 0 1 0 6.6 17.2A2.9 2.9 0 1 0 6.6 11.4M9 12.6C8.6 9.5 6.8 8 8 5.4C9.4 2.4 14.6 2.4 15.8 5.8C17.2 9.8 12.6 14.6 13.6 18.6C14.2 21 17.4 21.2 18.6 18.8',
  'M3.5 5C5 4.6 5.6 5.6 5.6 7V18M5.6 8C6.4 4.6 10 4.4 10 7.6V18M10 8C10.8 4.6 14.4 4.4 14.4 7.6V17C14.4 19.6 16.4 21 19 21M14.4 10C16 7.4 19.6 8.2 19 11.8C18.6 14.6 15.4 18 11.6 20.6',
  'M3.5 20H20.5M3.5 15.6H9C6.6 14.2 5.8 12 5.8 10.2C5.8 6.8 8.4 4.2 12 4.2C15.6 4.2 18.2 6.8 18.2 10.2C18.2 12 17.4 14.2 15 15.6H20.5',
  'M3 5C4.5 4.6 5.1 5.6 5.1 7V18M5.1 8C6 4.6 9.6 4.4 9.6 7.6V18M9.6 8C10.4 4.6 14 4.4 14 7.6V17.4C14 19.8 16 20.6 20.4 19.4M18 16.6L20.8 19.2L18.6 22',
  'M4 20L19.5 4.5M11 4H20V13M6.2 11.2L12.8 17.8',
  'M3.5 4.5C5.6 4.5 6.6 6.4 6.6 9V16M6.6 9C7.4 5 12 4 12 8.6V16.4C12 19.4 10.4 21 8 21M12 15.4A3.5 3.5 0 1 1 15.5 18.9C13.6 18.9 12.4 17.6 12 15.4',
  'M3 10L7 6.6L10.4 10L14 6.6L17.4 10L21 6.6M3 17L7 13.6L10.4 17L14 13.6L17.4 17L21 13.6',
  'M6 3C10 8.6 10 15.4 6 21M18 3C14 8.6 14 15.4 18 21M4 12H20',
];

/** Atlas 4x3 com a cobertura no canal alfa. `casa` é o lado de cada signo, em pontos; `menores` guarda também as reduções. */
export function texturaDoZodiaco(gl: WebGL2RenderingContext, casa = 64, menores = false): WebGLTexture {
  const c = document.createElement('canvas');
  c.width = casa * 4;
  c.height = casa * 3;
  const x = c.getContext('2d')!;
  x.strokeStyle = '#fff';
  x.lineWidth = 1.7;
  x.lineCap = x.lineJoin = 'round';
  SIGNOS.forEach((d, i) => {
    const folga = casa / 8, k = (casa - folga * 2) / 24;
    x.setTransform(k, 0, 0, k, (i % 4) * casa + folga, Math.floor(i / 4) * casa + folga);
    x.stroke(new Path2D(d));
  });
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, menores ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (menores) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
