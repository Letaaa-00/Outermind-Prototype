'use strict';
// Starter traits for the sample library: how each reference reads, row by row.
// Colour entries are [name, hex]. Everything else is a word or short phrase.
// New imports get colours read from the image and words from their title; the
// person crosses out what's wrong and adds what's missing on the details page.
const traitRows = ['Colour', 'Mood', 'Composition', 'Light', 'Texture', 'Subject'];

const starterTraits = {
  'ref-01': { Colour: [['cream', '#f2eee4'], ['tulip red', '#d8443a'], ['leaf green', '#3f8a4a']], Mood: ['playful', 'tidy'], Composition: ['small objects in a row', 'lots of white space'], Light: ['soft daylight'], Texture: ['folded card'], Subject: ['place cards', 'hand-drawn animals'] },
  'ref-02': { Colour: [['cool grey', '#d7d7d9'], ['bubblegum pink', '#eaa0c4'], ['sky blue', '#3d9fe0'], ['paper cream', '#f4ecdc']], Mood: ['playful', 'orderly'], Composition: ['3 × 3 grid', 'centred motifs'], Light: ['flat'], Texture: ['risograph grain'], Subject: ['illustrated tiles', 'everyday icons'] },
  'ref-03': { Colour: [['wood brown', '#5b3420'], ['butter yellow', '#e9c46a'], ['napkin white', '#f3f0ea']], Mood: ['nostalgic', 'warm'], Composition: ['top-down', 'crowded table'], Light: ['flash'], Texture: ['film grain', 'glossy syrup'], Subject: ['diner breakfast', 'pancakes'] },
  'ref-04': { Colour: [['mint', '#dfeee8'], ['green', '#2f9a5f'], ['deep blue', '#1f4f8c']], Mood: ['calm', 'informative'], Composition: ['numbered columns', 'vertical type'], Light: ['flat'], Texture: ['clean print'], Subject: ['report spread', 'stakeholder illustrations'] },
  'ref-05': { Colour: [['blush', '#e3b6a5'], ['lipstick red', '#b8323a'], ['warm white', '#f1ebe3']], Mood: ['intimate', 'candid'], Composition: ['contact sheet grid', 'handwritten captions'], Light: ['on-camera flash'], Texture: ['film grain'], Subject: ['portraits', 'friends at home'] },
  'ref-06': { Colour: [['grey', '#8d8d8f'], ['paper white', '#f2f0ec'], ['ink black', '#1c1c1e']], Mood: ['curious', 'quiet'], Composition: ['scattered images', 'big margins'], Light: ['flat'], Texture: ['matte paper'], Subject: ['photobook spread'] },
  'ref-07': { Colour: [['blush', '#efe2dc'], ['dusty pink', '#d8b2a8'], ['grey', '#9a9a9c']], Mood: ['romantic', 'dreamy'], Composition: ['frame of images', 'empty centre'], Light: ['soft'], Texture: ['collage cut-outs'], Subject: ['event invitation'] },
  'ref-08': { Colour: [['white', '#ffffff'], ['black', '#111111']], Mood: ['plain-spoken', 'personal'], Composition: ['one long list', 'text only'], Light: ['flat'], Texture: ['serif type'], Subject: ['magazine list', 'favourite things'] },
  'ref-09': { Colour: [['moss green', '#5f6b3c'], ['dusk pink', '#d9c3b6'], ['paper white', '#f5f3ef']], Mood: ['wistful', 'slow'], Composition: ['full-bleed left', 'small grid right'], Light: ['dusk'], Texture: ['film grain'], Subject: ['photo essay', 'countryside'] },
  'ref-10': { Colour: [['sky blue', '#6aa4dc'], ['cream', '#f1e6c8'], ['coral', '#e8775a']], Mood: ['friendly', 'optimistic'], Composition: ['wide horizon', 'nav on top'], Light: ['bright'], Texture: ['flat vector'], Subject: ['website header', 'clouds and hills'] },
  'ref-11': { Colour: [['pale grey', '#e9e9ef'], ['iridescent pink', '#e8b9d8'], ['mint', '#bfe3d4']], Mood: ['sparkly', 'handmade'], Composition: ['one word across the frame'], Light: ['soft, top-down'], Texture: ['glass beads'], Subject: ['script lettering'] },
  'ref-12': { Colour: [['grass green', '#6fa64d'], ['lake blue', '#2f7fb5'], ['brick red', '#9b3328'], ['paper cream', '#ece3cc']], Mood: ['calm', 'storybook'], Composition: ['three panels', 'horizon lines'], Light: ['flat'], Texture: ['cut paper', 'flat colour'], Subject: ['landscapes'] },
  'ref-13': { Colour: [['bright blue', '#3aa0d8'], ['white', '#ffffff']], Mood: ['crisp', 'festive'], Composition: ['two cards stacked', 'repeating stars'], Light: ['soft shadow'], Texture: ['die-cut paper'], Subject: ['greeting cards'] },
  'ref-14': { Colour: [['black', '#141414'], ['cream', '#efe4cc']], Mood: ['bold', 'systematic'], Composition: ['grid of marks', 'progression'], Light: ['flat'], Texture: ['print'], Subject: ['logo system', 'broadcast identity'] },
  'ref-15': { Colour: [['black', '#0e0e0e'], ['pale blue', '#a9c8e6'], ['cream', '#efe7cf'], ['sage', '#8fa89a']], Mood: ['collected', 'graphic'], Composition: ['flat lay', 'many small pieces'], Light: ['flat'], Texture: ['card stock', 'printed tickets'], Subject: ['labels and tags'] },
  'ref-16': { Colour: [['paper beige', '#efe8da'], ['graphite', '#6c6a66']], Mood: ['quiet', 'restrained'], Composition: ['small cluster', 'lots of empty paper'], Light: ['flat'], Texture: ['pencil line'], Subject: ['apples', 'line drawing'] },
  'ref-17': { Colour: [['red', '#d0281e'], ['black and white', '#8a8a8a']], Mood: ['loud', 'cheeky'], Composition: ['3 × 4 grid', 'tight crops'], Light: ['studio'], Texture: ['halftone photos'], Subject: ['baseball players', 'bubblegum'] },
  'ref-18': { Colour: [['wall white', '#ecebe8'], ['deep blue', '#25324a'], ['rust', '#a14a2c']], Mood: ['research', 'messy'], Composition: ['pinned wall', 'clusters'], Light: ['daylight'], Texture: ['photos and notes'], Subject: ['mood wall'] },
  'ref-19': { Colour: [['off-white', '#ecebe6'], ['charcoal', '#3a3a3a']], Mood: ['minimal', 'crafted'], Composition: ['centred object', 'punched holes'], Light: ['soft daylight'], Texture: ['thick paper', 'thread binding'], Subject: ['hand-bound book'] },
  'ref-20': { Colour: [['red', '#e0473a'], ['yellow', '#f2d03c'], ['green', '#3f9a4b'], ['white', '#ffffff']], Mood: ['playful', 'busy'], Composition: ['grid of cards', 'red frames'], Light: ['flat'], Texture: ['risograph'], Subject: ['illustrated cards', 'everyday scenes'] },
  'ref-21': { Colour: [['paper cream', '#f1e7cf'], ['tomato red', '#d6433a'], ['mustard', '#e7b93c'], ['green', '#3c8d52']], Mood: ['nostalgic', 'didactic'], Composition: ['labelled objects', 'loose grid'], Light: ['flat'], Texture: ['aged paper', 'flat print'], Subject: ['school chart'] },
  'ref-22': { Colour: [['mustard', '#d9a520'], ['burnt orange', '#b5541f']], Mood: ['wry', 'warm'], Composition: ['one word centred', 'flat field'], Light: ['even'], Texture: ['oil paint', 'liquid letters'], Subject: ['painted word'] },
  'ref-23': { Colour: [['sky blue', '#5d8fd0'], ['white', '#ffffff']], Mood: ['dreamy', 'wistful'], Composition: ['text over image', 'mountain at the bottom'], Light: ['bright'], Texture: ['photo'], Subject: ['painted words', 'mountain'] },
  'ref-24': { Colour: [['kraft beige', '#d8d0c2'], ['stamp red', '#b3271f']], Mood: ['crafted', 'romantic'], Composition: ['small mark centred'], Light: ['flat'], Texture: ['paper bag', 'rubber stamp'], Subject: ['stamp mark', 'jewellery brand'] },
  'ref-25': { Colour: [['baby pink', '#f0c4d2'], ['cream lace', '#efe6da'], ['silver', '#b9c2cc']], Mood: ['cool', 'playful'], Composition: ['centred portrait', 'cropped at the chest'], Light: ['soft daylight'], Texture: ['embroidery', 'lace'], Subject: ['embroidered cap', 'portrait'] },
  'ref-26': { Colour: [['turquoise', '#a7d3d7'], ['brick red', '#b3231a'], ['marigold', '#e0a24a'], ['chalk white', '#f4f1ea']], Mood: ['quiet', 'handmade', 'busy', 'bright'], Composition: ['doorway frame', 'figure off-centre', 'deep shadow'], Light: ['soft shade', 'bright street behind'], Texture: ['chalky plaster', 'embroidery', 'glossy'], Subject: ['flower seller', 'cut flowers', 'market stall'] },
  'ref-27': { Colour: [['kraft', '#c9b79c'], ['pink', '#e7a6a6'], ['red', '#c8282e']], Mood: ['nostalgic', 'tactile'], Composition: ['packet centred'], Light: ['soft'], Texture: ['glassine', 'printed label'], Subject: ['stationery labels'] },
  'ref-28': { Colour: [['banana yellow', '#e7c547'], ['denim blue', '#557aa8'], ['shade grey', '#6f6a63']], Mood: ['lively', 'proud'], Composition: ['figures centred', 'hanging fruit frame'], Light: ['bright day'], Texture: ['film'], Subject: ['banana seller', 'market stall'] },
  'ref-29': { Colour: [['wall blue', '#8eb9c4'], ['dress red', '#cf4a2a'], ['door green', '#4f6e57']], Mood: ['candid', 'lively'], Composition: ['doorway frame', 'two groups'], Light: ['hard sun'], Texture: ['peeling plaster'], Subject: ['street scene', 'red dress'] },
  'ref-30': { Colour: [['pale blue', '#a9c6cf'], ['signage red', '#c3302a'], ['cream', '#efe4cf']], Mood: ['busy', 'local'], Composition: ['tall facade', 'stacked signs'], Light: ['daylight'], Texture: ['painted wall'], Subject: ['shopfront', 'hand-painted type'] },
  'ref-32': { Colour: [['denim blue', '#2f3f63'], ['warm tan', '#b9825f'], ['black', '#141414']], Mood: ['tense', 'intimate'], Composition: ['tight crop', 'hands in focus'], Light: ['flash'], Texture: ['film'], Subject: ['hands', 'cigarette'] },
  'ref-33': { Colour: [['black', '#151515'], ['paper white', '#f2efe8']], Mood: ['orderly', 'decorative'], Composition: ['2-column grid', 'repeated frames'], Light: ['flat'], Texture: ['letterpress'], Subject: ['type specimen', 'borders'] },
  'ref-36': { Colour: [['oxblood', '#a3200f'], ['cream', '#f7f6f1'], ['chocolate', '#4a2a1d'], ['sage', '#a9cfc6']], Mood: ['playful', 'cosy', 'editorial'], Composition: ['sidebar and hero', 'rounded photo frame', 'script wordmark over image'], Light: ['warm studio'], Texture: ['soft plastic', 'faux fur'], Subject: ['homepage', 'skincare shelf'] },
  'ref-37': { Colour: [['black', '#0a0a0a'], ['marigold', '#fbc95d'], ['cream', '#fbfaf5'], ['studio grey', '#dcdfe3']], Mood: ['celebratory', 'loud', 'warm'], Composition: ['split banner', 'oversized numerals', 'logo centred in nav'], Light: ['flat studio'], Texture: ['glass bottle'], Subject: ['homepage', 'daily promotion'] },
  'ref-38': { Colour: [['black', '#111111'], ['cream', '#fff9e6'], ['mulberry', '#7a3a46'], ['smoke grey', '#f4f4f4']], Mood: ['quiet', 'literary', 'intimate'], Composition: ['full-bleed photograph', 'logo centred in nav', 'caption bottom left'], Light: ['soft daylight'], Texture: ['film grain', 'velvet'], Subject: ['homepage', 'holiday collection'] }
};

// The flower seller carries a worked example: one trait crossed out on a later
// look, one dropped, a note, a cultural reading and a style it belongs to.
const starterTraitHistory = {
  'ref-26': {
    crossed: ['Mood:busy', 'Texture:glossy'],
    hidden: ['Mood:bright'],
    note: 'The blue is the market I remember from Mérida.',
    looks: [
      { date: '2026-03-20', label: 'Saved from Pinterest', added: [], dropped: [] },
      { date: '2026-12-03', label: 'Craft market brief', added: ['Colour:turquoise', 'Mood:handmade'], dropped: ['Mood:bright'], sampled: 'The wall colour, into Market colour' },
      { date: '2026-12-14', label: 'After Codex made the landing page', added: ['Mood:quiet'], dropped: [] }
    ],
    readings: [{ audience: 'Mexico', text: 'The white embroidered dress is similar to a Yucatec huipil.', credit: 'Suggested by AI', reviewed: false }],
    source: 'Pinterest'
  }
};

// Parts already marked on the image (samples), so the worked example can be used on a board.
const starterRegions = {
  'ref-26': { 'Colour:turquoise': { x: 0, y: 0.02, w: 0.36, h: 0.3 }, 'Composition:doorway frame': { x: 0.3, y: 0.16, w: 0.6, h: 0.5 }, 'Texture:chalky plaster': { x: 0.02, y: 0.55, w: 0.22, h: 0.3 } },
  'ref-30': { 'Subject:hand-painted type': { x: 0.12, y: 0.25, w: 0.7, h: 0.3 } }
};

const starterStyles = [
  { id: 'style-market-colour', name: 'Market colour', refs: ['ref-26', 'ref-29', 'ref-30', 'ref-12'], keep: [], avoid: [], created: '2026-03-20', versions: [
    { v: 'v1', date: '2026-03-20', change: 'Made from the flower seller' },
    { v: 'v2', date: '2026-12-03', change: 'Added turquoise and handmade; dropped bright' },
    { v: 'v3', date: '2026-12-14', change: 'Added quiet after the landing page' }] }
];
