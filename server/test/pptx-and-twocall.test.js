import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { extractMedia, extractPptxText, PPTX_MIME } from '../src/ai/extract.js';
import { analyzeRequest } from '../src/ai/pipeline.js';

/**
 * Builds a minimal valid uncompressed/deflated ZIP archive representing a .pptx deck.
 */
function buildMockPptx(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, content } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const raw = Buffer.from(content, 'utf8');
    const comp = zlib.deflateRawSync(raw);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt32LE(comp.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(comp.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, comp);
    centralParts.push(central);
    offset += local.length + comp.length;
  }

  const cdBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, cdBuf, eocd]);
}

test('extractPptxText and extractMedia extract ordered text from PPTX slides without needing an AI key', async () => {
  const pptx = buildMockPptx([
    {
      name: 'ppt/slides/slide2.xml',
      content: '<p:sld><a:p><a:t>Budget &amp; Timeline: Rs 80,000 before Diwali</a:t></a:p></p:sld>',
    },
    {
      name: 'ppt/slides/slide1.xml',
      content: '<p:sld><a:p><a:t>Acme Bakery Website</a:t></a:p><a:p><a:t>5 pages with WhatsApp ordering</a:t></a:p></p:sld>',
    },
  ]);

  const direct = extractPptxText(pptx);
  assert.match(direct, /^Slide 1:\nAcme Bakery Website\n5 pages with WhatsApp ordering\n\nSlide 2:\nBudget & Timeline: Rs 80,000 before Diwali$/);

  const viaApi = await extractMedia({
    mimeType: PPTX_MIME,
    dataBase64: pptx.toString('base64'),
    filename: 'client-deck.pptx',
    provider: null,
  });
  assert.equal(viaApi.model, 'pptx-xml-parser');
  assert.match(viaApi.extractedText, /Acme Bakery Website/);
  assert.match(viaApi.extractedText, /Budget & Timeline/);
});

test('extractMedia rejects forged PPTX files without ZIP magic bytes', async () => {
  await assert.rejects(
    () => extractMedia({
      mimeType: PPTX_MIME,
      dataBase64: Buffer.from('not a real zip file').toString('base64'),
      filename: 'fake.pptx',
      provider: null,
    }),
    /do not match declared type/i,
  );
});

test('pipeline runs two AI calls (Extract + Communicate) and refines overview and questions from verified facts', async () => {
  let callIndex = 0;
  const mockProvider = {
    name: 'mock-two-call',
    model: 'mock-flash-lite',
    async generateJson() {
      callIndex += 1;
      if (callIndex === 1) {
        return {
          model: 'mock-flash-lite',
          text: JSON.stringify({
            projectTitle: 'Studio Portfolio',
            summary: 'Draft summary.',
            requirements: [
              {
                category: 'deliverable',
                status: 'confirmed',
                title: '4-page studio site',
                detail: 'Build a 4-page studio site.',
                quotes: ['4-page studio site'],
                impact: 'high',
              },
              {
                category: 'budget',
                status: 'missing',
                title: 'Project budget',
                detail: 'Not stated.',
                quotes: [],
                clarificationNeeded: 'What is the total budget?',
                impact: 'high',
              },
            ],
            contradictions: [],
            assumptions: ['Client supplies portfolio images'],
          }),
        };
      }
      return {
        model: 'mock-flash-lite',
        text: JSON.stringify({
          overview: 'Confirmed scope covers a 4-page studio site; budget and schedule still need client sign-off.',
          questions: [
            {
              text: 'What fixed budget range have you allocated for the 4-page studio site?',
              priority: 'high',
              group: 'timeline_budget',
              relatedIds: ['R2'],
            },
          ],
        }),
      };
    },
  };

  const out = await analyzeRequest('We need a 4-page studio site for our architecture firm in Pune.', {
    domain: 'web_dev',
    provider: mockProvider,
  });

  assert.equal(out.aiCalls, 2);
  assert.equal(out.brief.overview, 'Confirmed scope covers a 4-page studio site; budget and schedule still need client sign-off.');
  assert.ok(out.questions.some((q) => /fixed budget range/i.test(q.text)));
  assert.equal(out.brief.assumptions.length, 1);
  assert.equal(out.brief.assumptions[0].requiresApproval, true);
});
