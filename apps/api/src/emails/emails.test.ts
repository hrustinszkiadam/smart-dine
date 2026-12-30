import { describe, expect, it } from 'vitest';
import { createCalendar } from './calendar.js';
import { renderHtml, renderText } from './render.js';

const content = {
  locale: 'en',
  title: 'Fish & <b>Chips</b>',
  paragraphs: ['See you soon.'],
  details: [['Table', '4']] as [string, string][],
  link: { label: 'View', url: 'https://example.com/?a=1&b="2"' },
  footer: 'Footer',
};

describe('rendering', () => {
  it('escapes everything in HTML', () => {
    const html = renderHtml(content);
    expect(html).toContain('Fish &amp; &lt;b&gt;Chips&lt;/b&gt;');
    expect(html).toContain(
      'href="https://example.com/?a=1&amp;b=&quot;2&quot;"',
    );
  });

  it('says the same as plain text', () => {
    const text = renderText(content);
    expect(text).toContain('Fish & <b>Chips</b>');
    expect(text).toContain('Table: 4');
    expect(text).toContain(content.link.url);
  });
});

describe('createCalendar', () => {
  const calendar = createCalendar({
    id: 'abc',
    createdAt: new Date('2026-12-01T08:00:00.123Z'),
    startsAt: new Date('2026-12-30T18:00:00Z'),
    endsAt: new Date('2026-12-30T20:00:00Z'),
    title: 'Fűtőház; étterem',
    location: 'Fűtőház utca 1, 1111 Budapest, őűőűőűőűőűőűőűőűőűőűőűőűőűőű',
    url: 'https://example.com',
  });

  it('writes the times in UTC and escapes separators', () => {
    expect(calendar).toContain('DTSTAMP:20261201T080000Z\r\n');
    expect(calendar).toContain('DTSTART:20261230T180000Z\r\n');
    expect(calendar).toContain(String.raw`SUMMARY:Fűtőház\; étterem`);
  });

  it('keeps lines within 75 bytes without losing text', () => {
    for (const line of calendar.split('\r\n')) {
      expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    }
    expect(calendar.replaceAll('\r\n ', '')).toContain('őűőűőűőűőűőűőű');
  });
});
