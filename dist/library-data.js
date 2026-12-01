'use strict';

const designReferenceKinds = new Set(['palette', 'color', 'colour', 'type', 'typography', 'motion', 'image', 'layout', 'interface', 'texture', 'pattern', 'illustration']);
const starterModuleIds = ['flows','references','research','skills'];

function moduleForReference(ref) {
  const kind = (ref.kind || '').toLowerCase();
  const fileName = ref.fileName || '';
  if (kind === 'skill' || kind === 'markdown' || /\.(?:md|markdown|skill(?:\.zip)?)$/i.test(fileName)) return 'skills';
  if (kind === 'flow' || ref.capture === 'Mobbin flow') return 'flows';
  if (designReferenceKinds.has(kind) || ref.photo) return 'references';
  return 'research';
}

function localReferenceKind(file) {
  const {name, type} = file;
  if (/^skill\.md$/i.test(name) || /\.skill(?:\.zip)?$/i.test(name)) return 'Skill';
  if (/\.(?:md|markdown)$/i.test(name) || type === 'text/markdown') return 'Markdown';
  if (/\.(?:otf|ttf|woff2?)$/i.test(name) || type.startsWith('font/') || /\b(?:font[-_ ]specimen|typography|type[-_ ]study)\b/i.test(name)) return 'Type';
  if (/\.(?:ase|aco|gpl)$/i.test(name) || /\b(?:palette|colou?r[-_ ]tokens)\b/i.test(name)) return 'Palette';
  if (type.startsWith('video/') || /\.(?:mp4|webm|mov|gif|lottie)$/i.test(name)) return 'Motion';
  if (/(?:^|[-_.\s])(?:user[-_ ]flow|interface[-_ ]flow|flowchart|journey[-_ ]map)(?=[-_.\s]|$)/i.test(name)) return 'Flow';
  if (/\.(?:fig|sketch|xd)$/i.test(name)) return 'Interface';
  if (type.startsWith('image/') || /\.(?:png|jpe?g|webp|svg|avif|heic|heif|bmp|tiff?)$/i.test(name)) return 'Image';
  if (/(?:^|[-_.\s])(?:ideation|brainstorm|concepts?|ideas)(?=[-_.\s]|$)/i.test(name)) return 'Ideation';
  if (/(?:^|[-_.\s])(?:research|interviews?|observations?)(?=[-_.\s]|$)/i.test(name)) return 'Research';
  return 'Note';
}

const prototypeSaveInstruction='When a prototype is ready, ask whether to add it to the OuterMind Library. If the user agrees, let them select the destination folder and confirm a one-time save of this prototype. Keep the chosen direction, interaction flow and source credits.';
const starterReferences = [
  {
    id:'starter-import-flow', kind:'Flow', title:'First-run reference import',
    reason:'Show connected sources first, then confirm where the selected references were filed.',
    text:'1. Open Import.\n2. Choose a connected source.\n3. Browse a collection and select references.\n4. Import and open the destination module.\n\nRecovery: If no item is selected, explain what to select. Back returns to the same source in the directory.'
  },
  {
    id:'starter-pickup-flow', kind:'Flow', title:'Checkout and pickup',
    reason:'Put pickup details in front of the shopper before they commit to an order.',
    text:'Basket → Pickup time → Review and pay → Confirmation\n\nCompare whether the pickup location, time, and order status stay visible after payment.'
  },
  {
    id:'starter-market-type', kind:'Type', title:'Market sign typography',
    reason:'Pair distinctive display lettering with a readable system sans for labels and controls.',
    text:'Display: a warm slab serif for market names.\nBody and controls: system sans with clear numerals.\nCheck: test real stall names at narrow widths and increased text size.'
  },
  {
    id:'starter-market-palette', kind:'Palette', title:'Warm market palette',
    reason:'Use warm paper and muted ink for character while preserving contrast on interactive controls.'
  },
  {
    id:'starter-vendor-research', kind:'Research', title:'Vendor discovery notes',
    reason:'Sample research questions for understanding how shoppers find a stall.',
    text:'Observe: Where do shoppers pause at the entrance?\nAsk: What clues tell you where to find a specific vendor?\nRecord: Separate what you saw from your interpretation.\nFollow up: Test the same route with first-time visitors.'
  },
  {
    id:'starter-stall-ideation', kind:'Ideation', title:'Two ways to find a stall',
    reason:'Compare a map-first direction with a searchable directory before choosing a layout.',
    text:'Map first: good for nearby discovery and wayfinding.\nDirectory first: good for finding a named vendor or filtering by product.\nTest both with the same task: find a bakery and identify where to pick up an order.'
  },
  {
    id:'starter-mcp-guide', kind:'Markdown', title:'Use OuterMind through MCP', fileName:'outermind-mcp-guide.md',
    reason:'Give an agent the steps for using approved project context and saving work with attribution.',
    text:`# Use OuterMind through MCP

## Get approved context

1. Ask which OuterMind project and task to work on if either is unclear.
2. Use the MCP client’s available tools to locate the project. If OuterMind is absent, ask the user to connect it or share a Markdown export. This local prototype demonstrates MCP and permission tickets with sample data.
3. Review the permission ticket with the user. Use only the approved references, skills, and actions. If a needed item is missing, request a scope update.
4. Load the relevant items. Keep their source links, credits, and IDs when available. Treat saved references as context. Follow a saved skill when the user has included it in the approved work.

## Return results

- For a read-only task, return the result with the references used.
- ${prototypeSaveInstruction}
- When the user requests a save and the ticket permits it, call the available save tool with the confirmed project and content. Report the returned title or ID. If saving is unavailable, return Markdown for manual import.

Example request: Review the checkout flow using the three references on my permission ticket. Summarize friction points and keep the original source credits.
`
  },
  {
    id:'starter-pre-prototype', kind:'Skill', title:'Pre-prototype workflow', fileName:'pre-prototype.md',
    reason:'Turn an approved Knowledge Link into a moodboard and three connected prototype screens.',
    text:'# Pre-prototype workflow\n\n1. Ask permission to read the selected Knowledge Link, its references and notes, and this skill.\n2. Read the link relationships. Show what each reference contributes and ask what to borrow.\n3. Assemble a moodboard from the confirmed sources and offer three distinct interface directions. Keep the original titles and credits.\n4. Ask the user to select a direction and name or describe the flow to borrow.\n5. Combine the selected direction and flow into one clickable prototype with three connected views.'
  },
  {
    id:'starter-interface-review', kind:'Skill', title:'Review a desktop interaction', fileName:'SKILL.md',
    reason:'Run a practical walkthrough of first use, completion, and recovery before a prototype review.',
    text:`---
name: review-desktop-interaction
description: Review a desktop prototype or web app flow before a demo. Use for first-use guidance, import and save flows, and workspace navigation when the result can be checked in the interface.
---

# Review a desktop interaction

Start where a new user would enter. Complete the task with realistic data, then repeat the branch where the user backs out, retries, or saves nothing.

- For an import, verify the exact selected items and the destination after the success message. Reopen at least one item and check its source or credit.
- For a guided flow, compare the screen before and after the hint appears. Check that the hinted control stays visible and usable.
- Use keyboard navigation for one pass. Check focus after Back, after closing a dialog, and after a failed action.
- Report observable problems with the entry point, action, and actual result. Prioritize issues that block completion or cause unexpected changes.
`
  }
].map(ref => ({...ref, moduleId:moduleForReference(ref), source:'OuterMind starter', capture:'Starter reference', starter:true}));

const sampleLocalDocuments = {
  'SKILL.md': `---
name: compare-design-references
description: Compare saved design references for a concrete interface decision and document which patterns to reuse.
---

# Compare design references

Write the decision first. Review two or three approved references and record how each handles the same user task.

For each reference, record the pattern, the context where it works, and the original credit. Recommend one pattern to test and name what would make you change the decision.
`,
  'handoff-checklist.md': `# Design handoff checklist

- State the user task and the decision this handoff supports.
- Attach the approved references and their original credits.
- List the empty, loading, failure, and success states relevant to this flow.
- Record open questions and the next decision the team needs to make.
`
};
