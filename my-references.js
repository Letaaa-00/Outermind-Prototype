'use strict';

// The owner's own references (standalone app). They replace the built-in
// sample library. Images live in library-assets/refs/.
// `source` is only filled in where it could be verified from the image itself;
// the rest are left blank until the original source is found.
(() => {
  const mine = [
    ['01', 'Folded paper place cards', 'Print'],
    ['02', 'Illustrated tile series on grey', 'Illustration'],
    ['03', 'Diner breakfast tray, vintage photograph', 'Photography'],
    ['04', 'Green report spread with illustrated stakeholders', 'Layout'],
    ['05', 'Contact sheet of candid film portraits', 'Photography'],
    ['06', 'Open photobook with scattered small images', 'Layout'],
    ['07', 'Invitation framed by a ring of collaged images', 'Print'],
    ['08', 'The Essentials: Sofia Coppola', 'Layout', 'Self Service Magazine'],
    ['09', 'Landscape photo essay spread', 'Layout'],
    ['10', 'Illustrated site header with sky and clouds', 'Interface'],
    ['11', 'Script lettering in glass beads', 'Type'],
    ['12', 'Flat-colour landscape plates', 'Illustration', 'Hans Kappler'],
    ['13', 'Die-cut cards in blue and white', 'Print'],
    ['14', 'PBS identity, 1984', 'Identity', 'Chermayeff & Geismar'],
    ['15', 'Cut-out labels and tags on black', 'Illustration'],
    ['16', 'Pencil apples on cream paper', 'Illustration'],
    ['17', 'Baseball players cropped into a red grid', 'Layout', 'The Athletic'],
    ['18', 'Mood wall of photographs and notes', 'Layout'],
    ['19', 'Hand-bound book with punched holes', 'Print'],
    ['20', 'Riso-style illustrated cards', 'Illustration'],
    ['21', 'Vintage school chart in flat colour', 'Illustration']
  ].map(([n, title, kind, source = '']) => ({
    id: 'ref-' + n, title, kind, source, photo: 'library-assets/refs/' + n + '.jpg',
    moduleId: 'references', capture: 'Saved reference', starter: true
  }));

  starterReferences.splice(0, starterReferences.length, ...mine);

  // Drop the old sample references from a saved library so they don't linger,
  // and let app.js re-seed the new ones.
  try {
    const db = JSON.parse(localStorage.getItem('outermind-web-v1'));
    if (db?.refs?.some(ref => ref.starter && !ref.id.startsWith('ref-'))) {
      db.refs = db.refs.filter(ref => !ref.starter);
      delete db.starterLibraryVersion;
      localStorage.setItem('outermind-web-v1', JSON.stringify(db));
    }
  } catch {}
})();
