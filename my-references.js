'use strict';

// The owner's own references (standalone app). They replace the built-in
// sample library. Images live in library-assets/refs/.
// `year` follows standard citation (Artist, Title, Year) and is filled only where it is known.
// `source` is only filled in where it could be verified from the image itself;
// the rest are left blank until the original source is found.
(() => {
  const mine = [
    ['01', 'Folded paper place cards', 'Print'],
    ['02', 'Illustrated tile series on grey', 'Illustration'],
    ['03', 'Diner breakfast tray, vintage photograph', 'Photography'],
    ['04', 'Green report spread with illustrated stakeholders', 'Layout'],
    ['05', 'Contact sheet of candid film portraits', 'Photography', 'Sofia Coppola, Archive'],
    ['06', 'Open photobook with scattered small images', 'Layout'],
    ['07', 'Invitation framed by a ring of collaged images', 'Print'],
    ['08', 'The Essentials: Sofia Coppola', 'Layout', 'Self Service Magazine'],
    ['09', 'Landscape photo essay spread', 'Layout'],
    ['10', 'Illustrated site header with sky and clouds', 'Interface'],
    ['11', 'Script lettering in glass beads', 'Type'],
    ['12', 'Flat-colour landscape plates', 'Illustration', 'Hans Kappler'],
    ['13', 'Die-cut cards in blue and white', 'Print'],
    ['14', 'PBS identity', 'Identity', 'Chermayeff & Geismar', '1984'],
    ['15', 'Cut-out labels and tags on black', 'Illustration'],
    ['16', 'Apples', 'Drawing', 'Ellsworth Kelly', '1949'],
    ['17', 'Baseball players cropped into a red grid', 'Layout', 'The Athletic'],
    ['18', 'Mood wall of photographs and notes', 'Layout'],
    ['19', 'Hand-bound book with punched holes', 'Print'],
    ['20', 'Riso-style illustrated cards', 'Illustration'],
    ['21', 'Vintage school chart in flat colour', 'Illustration'],
    ['22', 'Adios', 'Painting', 'Ed Ruscha', '1967'],
    ['23', 'Mañana', 'Painting', 'Ed Ruscha', '2009'],
    ['24', 'Artefactos de Amor stamp mark', 'Identity', 'Nannette Mariela'],
    ['25', 'Bien Ricotta embroidered cap', 'Identity', 'Nannette Mariela'],
    ['26', 'Flower seller in a turquoise doorway', 'Photography'],
    ['27', 'La Papelería adhesive labels in glassine', 'Identity'],
    ['28', 'Banana seller with hanging bunches', 'Photography'],
    ['29', 'Woman in red dress beside a green door', 'Photography'],
    ['30', 'La Casa de los Dulces painted facade', 'Type']
  ].map(([n, title, kind, source = '', year = '']) => ({
    id: 'ref-' + n, title, kind, source, year, photo: 'library-assets/refs/' + n + '.jpg',
    moduleId: 'references', capture: 'Saved reference', starter: true
  }));

  starterReferences.splice(0, starterReferences.length, ...mine);

  // Keep a saved library in step with this list: drop the old sample
  // references, and refresh title, kind, source and image of these ones by id.
  try {
    const db = JSON.parse(localStorage.getItem('outermind-web-v1'));
    if (db?.refs) {
      const byId = new Map(mine.map(ref => [ref.id, ref]));
      if (db.refs.some(ref => ref.starter && !byId.has(ref.id))) {
        db.refs = db.refs.filter(ref => !ref.starter || byId.has(ref.id));
        delete db.starterLibraryVersion;
      }
      db.refs = db.refs.map(ref => byId.has(ref.id) && ref.starter
        ? {...ref, title: byId.get(ref.id).title, kind: byId.get(ref.id).kind, source: byId.get(ref.id).source, year: byId.get(ref.id).year, photo: byId.get(ref.id).photo} : ref);
      // Add any references that were added to the list after this library was first saved.
      const have = new Set(db.refs.map(ref => ref.id));
      db.refs.push(...mine.filter(ref => !have.has(ref.id)));
      localStorage.setItem('outermind-web-v1', JSON.stringify(db));
    }
  } catch {}
})();
