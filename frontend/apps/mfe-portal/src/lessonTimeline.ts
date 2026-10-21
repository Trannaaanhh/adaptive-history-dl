export function parseMarkdownSections(markdown?: string | null) {
  const sections = { context: '', campaign: '', outcomes: '', lessons: '' };
  for (const section of (markdown ?? '').replace(/\r\n/g, '\n').split(/^##[ \t]+/m)) {
    const [heading, ...lines] = section.split('\n');
    const content = lines.join('\n').trim();
    if (/Bối cảnh/i.test(heading)) sections.context = content;
    else if (/Diễn biến/i.test(heading)) sections.campaign = content;
    else if (/Kết quả/i.test(heading)) sections.outcomes = content;
    else if (/Bài học|Tư liệu/i.test(heading)) sections.lessons = content;
  }
  return sections;
}

export type TimelineSlide = { title: string; content: string };

export function buildTimelineSlides(campaign: string, summary?: string): TimelineSlide[] {
  const content = campaign.replace(/\r\n/g, '\n').trim();
  if (!content) return summary?.trim() ? [{ title: 'Tổng quan sự kiện', content: summary.trim() }] : [];

  // Keep indented sub-points with their milestone and preserve author order.
  const blocks = /^###\s+/m.test(content)
    ? content.split(/(?=^###[ \t]+)/m)
    : /^(?:[-*+] |\d+[.)] )/m.test(content)
      ? content.split(/(?=^(?:[-*+][ \t]+|\d+[.)][ \t]+))/m)
      : content.split(/\n\s*\n/);

  return blocks.filter(block => block.trim()).map((block, index) => {
    const text = block.trim().replace(/^(?:[-*+][ \t]+|\d+[.)][ \t]+)/, '');
    if (/^###\s+/.test(text)) {
      const [heading, ...body] = text.split('\n');
      return { title: heading.replace(/^###[ \t]+/, '').replace(/\*\*|__/g, ''), content: body.join('\n').trim() };
    }
    const plain = text.replace(/\*\*|__/g, '');
    const separator = plain.search(/:\s+/);
    if (separator > 0 && separator < 140) {
      return { title: plain.slice(0, separator), content: plain.slice(separator + 1).trim() };
    }
    return { title: `Mốc ${index + 1}`, content: text };
  });
}
