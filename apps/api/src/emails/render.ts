export interface EmailContent {
  locale: string;
  title: string;
  paragraphs: string[];
  details: [label: string, value: string][];
  link: { label: string; url: string } | null;
  footer: string;
}

/** Email apps ignore style sheets, so the styles are on the elements. */
export function renderHtml({
  locale,
  title,
  paragraphs,
  details,
  link,
  footer,
}: EmailContent) {
  const rows = details.map(
    ([label, value]) =>
      `<tr><td style="padding:4px 16px 4px 0;color:#6b5f56;vertical-align:top">${escape(label)}</td><td style="padding:4px 0">${escape(value)}</td></tr>`,
  );
  const button = link
    ? `<p style="margin:24px 0"><a href="${escape(link.url)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#2b211b;color:#ffffff;text-decoration:none">${escape(link.label)}</a></p>`
    : '';
  return `<!doctype html>
<html lang="${locale}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escape(title)}</title></head>
<body style="margin:0;padding:24px 16px;background:#f7f3ee;color:#2b211b;font:16px/1.5 system-ui,sans-serif">
<div style="max-width:520px;margin:0 auto;padding:24px;border-radius:12px;background:#ffffff">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${escape(title)}</h1>
${paragraphs.map((text) => `<p style="margin:0 0 16px">${escape(text)}</p>`).join('\n')}
<table role="presentation" style="border-collapse:collapse">${rows.join('')}</table>
${button}
<p style="margin:24px 0 0;color:#6b5f56;font-size:13px">${escape(footer)}</p>
</div>
</body>
</html>`;
}

export const renderText = ({
  title,
  paragraphs,
  details,
  link,
  footer,
}: EmailContent) =>
  [
    title,
    ...paragraphs,
    details.map(([label, value]) => `${label}: ${value}`).join('\n'),
    ...(link ? [`${link.label}: ${link.url}`] : []),
    footer,
  ].join('\n\n');

const entities: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};
const escape = (text: string) =>
  text.replaceAll(/[&<>"']/g, (character) => entities[character]!);
