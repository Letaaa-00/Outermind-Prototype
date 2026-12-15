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
    ['30', 'La Casa de los Dulces painted facade', 'Type'],
    ['32', 'Private Views', 'Photography', 'Barbara Crane', '1980\u201384'],
    ['33', 'Printer\'s border specimens, 12 point', 'Type']
  ].map(([n, title, kind, source = '', year = '']) => ({
    id: 'ref-' + n, title, kind, source, year, photo: 'library-assets/refs/' + n + '.jpg',
    moduleId: 'references', capture: 'Saved reference', starter: true
  }));

  // Writing: passages saved as text. `pull` is the line shown on the tile.
  const writings = [
    { id: 'ref-34', title: 'He Disappeared into Complete Silence', kind: 'Writing', source: 'Louise Bourgeois', year: '1947',
      pull: 'She kept on waiting. And she grew littler and littler.',
      text: "A man and a woman lived together. On one evening, he did not come back home from work, and she waited. She kept on waiting. And she grew littler and littler. Later, a neighbor stopped by out of friendship and there he found her, in the armchair, the size of a pea." },
    { id: 'ref-31', title: 'The Great Gatsby, closing passage', kind: 'Writing', source: 'F. Scott Fitzgerald', year: '1925',
      pull: 'So we beat on, boats against the current, borne back ceaselessly into the past.',
      text: "I spent my Saturday nights in New York because those gleaming, dazzling parties of his were with me so vividly that I could still hear the music and the laughter faint and incessant from his garden and the cars going up and down his drive. One night I did hear a material car there and saw its lights stop at his front steps. But I didn't investigate. Probably it was some final guest who had been away at the ends of the earth and didn't know that the party was over.\n\nOn the last night, with my trunk packed and my car sold to the grocer, I went over and looked at that huge incoherent failure of a house once more. On the white steps an obscene word, scrawled by some boy with a piece of brick, stood out clearly in the moonlight and I erased it, drawing my shoe raspingly along the stone. Then I wandered down to the beach and sprawled out on the sand.\n\nMost of the big shore places were closed now and there were hardly any lights except the shadowy, moving glow of a ferryboat across the Sound. And as the moon rose higher the inessential houses began to melt away until gradually I became aware of the old island here that flowered once for Dutch sailors' eyes—a fresh, green breast of the new world. Its vanished trees, the trees that had made way for Gatsby's house, had once pandered in whispers to the last and greatest of all human dreams; for a transitory enchanted moment man must have held his breath in the presence of this continent, compelled into an aesthetic contemplation he neither understood nor desired, face to face for the last time in history with something commensurate to his capacity for wonder.\n\nAnd as I sat there brooding on the old, unknown world, I thought of Gatsby's wonder when he first picked out the green light at the end of Daisy's dock. He had come a long way to this blue lawn and his dream must have seemed so close that he could hardly fail to grasp it. He did not know that it was already behind him, somewhere back in that vast obscurity beyond the city, where the dark fields of the republic rolled on under the night.\n\nGatsby believed in the green light, the orgastic future that year by year recedes before us. It eluded us then, but that's no matter—tomorrow we will run faster, stretch out our arms farther. . . . And one fine morning—\n\nSo we beat on, boats against the current, borne back ceaselessly into the past." }
  ].map(item => ({...item, moduleId: 'references', capture: 'Saved reference', starter: true}));
  mine.push(...writings);

  // Skills: reusable instructions and tools. `reason` is the note shown on the detail page.
  mine.push({
    id: 'ref-35', title: 'Impeccable', kind: 'Skill', source: 'Paul Bakaus, impeccable.style', year: '',
    reason: 'A design skill for AI coding agents: a shared design vocabulary plus commands (audit, polish, distill, critique) that steer an agent\u2019s frontend work.',
    photo: 'library-assets/refs/35.jpg', moduleId: 'skills', capture: 'Saved reference', starter: true
  });

  // Interface flows: live sites saved as screens. Credit is the site itself.
  mine.push(
    { id: 'ref-36', title: 'Soft Services', kind: 'Flow', source: 'softservices.com', year: '', photo: 'library-assets/refs/36.jpg', detailPhoto: 'library-assets/refs/36-full.jpg', moduleId: 'flows', capture: 'Saved reference', starter: true },
    { id: 'ref-37', title: 'Flamingo Estate', kind: 'Flow', source: 'flamingoestate.com', year: '', photo: 'library-assets/refs/37.jpg', detailPhoto: 'library-assets/refs/37-full.jpg', moduleId: 'flows', capture: 'Saved reference', starter: true },
    { id: 'ref-38', title: 'Flore Flore', kind: 'Flow', source: 'flore-flore.com', year: '', photo: 'library-assets/refs/38.jpg', detailPhoto: 'library-assets/refs/38-full.jpg', moduleId: 'flows', capture: 'Saved reference', starter: true }
  );

  // Everything keeps its original order; these two are slotted in near the top
  // (first and second) instead of at the end.
  [['ref-25', 0], ['ref-32', 1]].forEach(([id, at]) => {
    const i = mine.findIndex(ref => ref.id === id);
    if (i !== at) mine.splice(at, 0, ...mine.splice(i, 1));
  });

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
        ? {...ref, title: byId.get(ref.id).title, kind: byId.get(ref.id).kind, source: byId.get(ref.id).source, year: byId.get(ref.id).year, photo: byId.get(ref.id).photo, text: byId.get(ref.id).text, pull: byId.get(ref.id).pull, detailPhoto: byId.get(ref.id).detailPhoto} : ref);
      // Add any references that were added to the list after this library was first saved.
      const have = new Set(db.refs.map(ref => ref.id));
      db.refs.push(...mine.filter(ref => !have.has(ref.id)));
      // Keep the library in this list's order (references you add yourself stay on top).
      const rank = new Map(mine.map((ref, i) => [ref.id, i]));
      const own = db.refs.filter(ref => !rank.has(ref.id));
      db.refs = [...own, ...db.refs.filter(ref => rank.has(ref.id)).sort((a, b) => rank.get(a.id) - rank.get(b.id))];
      localStorage.setItem('outermind-web-v1', JSON.stringify(db));
    }
  } catch {}
})();
