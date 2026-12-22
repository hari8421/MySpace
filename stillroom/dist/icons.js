const art = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M7 14h1m3 0h1m3 0h1M7 17h1m3 0h1"/>',
  photo: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 6"/>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
  lotus:
    '<path d="M12 15C7.5 11 9 6 12 3c3 3 4.5 8 0 12Z"/><path d="M12 20C6.5 20 3 16 2 10c5.5 0 9 3.5 10 10Zm0 0c5.5 0 9-4 10-10-5.5 0-9 3.5-10 10Z"/>',
  headphones:
    '<path d="M3.5 15v-3a8.5 8.5 0 0 1 17 0v3"/><rect x="3" y="12" width="4.5" height="8" rx="2"/><rect x="16.5" y="12" width="4.5" height="8" rx="2"/>',
  book: '<path d="M12 6C9 4 5.5 3.8 2.5 5v14c3-.9 6.5-.7 9.5 1.1 3-1.8 6.5-2 9.5-1.1V5c-3-1.2-6.5-1-9.5 1Zm0 0v14"/>',
  feather:
    '<path d="M20.5 3.5c-4-2-10 .8-12.5 7.5l-1.5 6.5 6.5-1.5c6-2.5 9.5-8.5 7.5-12.5Z"/><path d="m3 21 13-13m-7 7h5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1.8V4m0 16v2.2M1.8 12H4m16 0h2.2M4.7 4.7l1.6 1.6m11.4 11.4 1.6 1.6M4.7 19.3l1.6-1.6M17.7 6.3l1.6-1.6"/>',
  sunrise:
    '<path d="M2 17h20M5 21h14M7 17a5 5 0 1 1 10 0M12 3v4M4 8l2.5 2.5M20 8l-2.5 2.5M2 13l2 .7m18-.7-2 .7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l3.6 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  play: '<path fill="currentColor" stroke="none" d="M6 4.5a1 1 0 0 1 1.5-.85l13 7.5a1 1 0 0 1 0 1.7l-13 7.5a1 1 0 0 1-1.5-.85Z"/>',
  pause:
    '<path fill="currentColor" stroke="none" d="M5 4h5v16H5zm9 0h5v16h-5z"/>',
  device:
    '<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M12 16v4m-5 1h10"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  prev: '<path d="m15 5-7 7 7 7"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  waves: '<path d="M3 10v4m4-8v12m5-16v20m5-17v14m4-9v4"/>',
  note: '<path d="M9 18V6l11-2v12M9 9l11-2"/><ellipse cx="6" cy="18.5" rx="3" ry="2.5"/><ellipse cx="17" cy="16.5" rx="3" ry="2.5"/>',
  folder: '<path d="M3 7V5h7l2 3h9v12H3Z"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M3 16v5h18v-5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4Z"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  skip: '<path d="m5 5 11 7-11 7ZM19 5v14"/>',
  back: '<path d="m19 5-11 7 11 7ZM5 5v14"/>',
  volume:
    '<path d="M3 9h4l5-5v16l-5-5H3Zm13-1c2 2 2 6 0 8m3-11c4 4 4 10 0 14"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h.2M3 12h.2M3 18h.2"/>',
  cloud:
    '<path d="M6 17a4 4 0 0 1 0-8 6 6 0 0 1 11.5-1A4.5 4.5 0 0 1 18 17M7 19l-1 2m6-2-1 2m6-2-1 2"/>',
  leaf: '<path d="M3 17C2 7 10 3 21 3c0 11-4 17-12 17"/><path d="m3 22 12-13"/>',
  moon: '<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/>',
  edit: '<path d="m4 16-1 5 5-1L21 7l-4-4Zm10-10 4 4"/>',
  external: '<path d="M14 3h7v7m0-7L10 14M10 5H4v15h15v-6"/>',
  settings:
    '<path d="M3 6h7m4 0h7M3 12h12m4 0h2M3 18h3m4 0h11"/><circle cx="12" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>',
};
export function icon(name) {
  return (
    '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (art[name] || "") +
    "</svg>"
  );
}
