// Each inner array is a stanza or prose paragraph. Its numbers group the
// original memory cues into printed lines, without duplicating the text.
const layouts = {
  sea: [[1, 1, 1, 1], [1, 1, 1, 1]],
  dew: [[1, 1], [1, 1]],
  snow: [[1, 1], [2, 2], [1, 1], [1, 1]],
  autumn: [[1], [2], [1]],
  rhymes: [[2, 2, 1, 1]],
  tails: [[1, 1, 1], [1, 1, 1], [1, 1, 1], [1, 1, 1]],
  'garden-five': [[1, 1], [1, 1]],
};

export function passageParagraphs(lesson) {
  const lines = lesson.lines.map(line => line.text);
  if (!lines.length) return [];
  const layout = layouts[lesson.id];
  if (!layout) return [lines.join('\n')];

  let start = 0;
  return layout.map(stanza => stanza.map(length => {
    const line = lines.slice(start, start + length).join('');
    start += length;
    return line;
  }).join('\n'));
}

export function passageRecording(lesson) {
  return lesson.lines.length ? './src/assets/lark/voice/whole/' + lesson.id + '.mp3' : null;
}
