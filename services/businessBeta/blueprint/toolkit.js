'use strict';

// The implementation toolkit: working files built from the same approved Blueprint version as the PDF, packed as a zip.
// Every file states the reference and version it came from. Nothing here adds content the founder did not approve.
const zlib = require('zlib');
const { SECTIONS, toText } = require('./document');
const { renderPdf } = require('./pdf');

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

// A standard zip archive (deflate), readable by every operating system's built-in unzip.
function zip(files, when = new Date()) {
  const dosTime = ((when.getHours() << 11) | (when.getMinutes() << 5) | Math.floor(when.getSeconds() / 2)) & 0xffff;
  const dosDate = (((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate()) & 0xffff;
  const local = []; const central = []; let offset = 0;
  for (const [name, content] of files) {
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const packed = zlib.deflateRawSync(data);
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6); head.writeUInt16LE(8, 8);
    head.writeUInt16LE(dosTime, 10); head.writeUInt16LE(dosDate, 12); head.writeUInt32LE(crc, 14); head.writeUInt32LE(packed.length, 18); head.writeUInt32LE(data.length, 22); head.writeUInt16LE(nameBuf.length, 26);
    local.push(head, nameBuf, packed);
    const dir = Buffer.alloc(46); dir.writeUInt32LE(0x02014b50, 0); dir.writeUInt16LE(20, 4); dir.writeUInt16LE(20, 6); dir.writeUInt16LE(0x0800, 8); dir.writeUInt16LE(8, 10);
    dir.writeUInt16LE(dosTime, 12); dir.writeUInt16LE(dosDate, 14); dir.writeUInt32LE(crc, 16); dir.writeUInt32LE(packed.length, 20); dir.writeUInt32LE(data.length, 24); dir.writeUInt16LE(nameBuf.length, 28); dir.writeUInt32LE(offset, 42);
    central.push(dir, nameBuf);
    offset += head.length + nameBuf.length + packed.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(centralBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, centralBuf, end]);
}

const csvCell = (value) => `"${String(value).replace(/"/g, '""')}"`;

// The files, as [name, content] pairs.
function toolkitFiles(draft, { reference, version, company, created }) {
  const stamp = `From ${reference}, version ${version}.`;
  const title = (name) => (SECTIONS.find(([key]) => key === name) || [null, name])[1];
  const checklist = (text) => text.split('\n').map((line) => line.replace(/^\s*[-•]\s+/, '- [ ] ').replace(/^\s*(\d+)\.\s+/, '- [ ] ')).join('\n');
  const measures = draft.measurement.split('\n').map((line) => line.replace(/^\s*[-•]\s+/, '').trim()).filter(Boolean);
  return [
    ['README.txt', [`AI Business Blueprint toolkit${company ? ` for ${company}` : ''}`, stamp, '', 'blueprint.pdf                  the Blueprint itself', '01-roadmap-checklist.md        the 30/60/90-day roadmap as a checklist', '02-measurement-tracker.csv     a weekly sheet for the measures in the Blueprint (opens in Excel or Google Sheets)', '03-playbooks-and-prompts.md    the implementation steps and the prompts to start from', '04-open-questions.md           what to verify before acting, and the sources used', 'blueprint.md                   the full text, to copy from', ''].join('\n')],
    ['blueprint.pdf', renderPdf(toText(draft, { reference, version, company }), { reference, created })],
    ['01-roadmap-checklist.md', `# ${title('roadmap')}\n\n${stamp}\n\n${checklist(draft.roadmap)}\n`],
    ['02-measurement-tracker.csv', `${['Week starting', ...measures.map((m) => m.slice(0, 80)), 'Notes'].map(csvCell).join(',')}\n${Array.from({ length: 12 }, (_, w) => [`Week ${w + 1}`, ...measures.map(() => ''), ''].map(csvCell).join(',')).join('\n')}\n`],
    ['03-playbooks-and-prompts.md', `# ${title('playbooks')}\n\n${stamp}\n\n${draft.playbooks}\n`],
    ['04-open-questions.md', `# ${title('sources_and_unknowns')}\n\n${stamp}\n\n${draft.sources_and_unknowns}\n`],
    ['blueprint.md', toText(draft, { reference, version, company })],
  ];
}

function renderToolkit(draft, meta) { return zip(toolkitFiles(draft, meta), meta.created); }

module.exports = { renderToolkit, toolkitFiles, zip, crc32 };
