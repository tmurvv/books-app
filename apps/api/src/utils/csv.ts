type CsvRecordParseState = {
  rows: string[][];
  currentRow: string[];
  currentValue: string;
  inQuotes: boolean;
  skipNextQuote: boolean;
  skipNextLf: boolean;
};

export const normalizeWhitespace = (value: string): string => {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

export const parseCsvRecords = (rawCsv: string): string[][] => {
  const content = rawCsv.replace(/^\uFEFF/, '');
  const state = Array.from(content).reduce<CsvRecordParseState>(
    (accumulator, character, index) => {
      if (accumulator.skipNextLf && character === '\n') {
        accumulator.skipNextLf = false;
        return accumulator;
      }

      if (accumulator.skipNextQuote) {
        accumulator.skipNextQuote = false;
        return accumulator;
      }

      if (character === '"') {
        const nextCharacter = content[index + 1];
        if (accumulator.inQuotes && nextCharacter === '"') {
          accumulator.currentValue += '"';
          accumulator.skipNextQuote = true;
          return accumulator;
        }

        accumulator.inQuotes = !accumulator.inQuotes;
        return accumulator;
      }

      if (character === ',' && !accumulator.inQuotes) {
        accumulator.currentRow.push(accumulator.currentValue);
        accumulator.currentValue = '';
        return accumulator;
      }

      if ((character === '\n' || character === '\r') && !accumulator.inQuotes) {
        accumulator.currentRow.push(accumulator.currentValue);
        accumulator.rows.push(accumulator.currentRow);
        accumulator.currentRow = [];
        accumulator.currentValue = '';
        accumulator.skipNextLf = character === '\r';
        return accumulator;
      }

      accumulator.currentValue += character;
      return accumulator;
    },
    {
      rows: [],
      currentRow: [],
      currentValue: '',
      inQuotes: false,
      skipNextQuote: false,
      skipNextLf: false,
    },
  );

  if (state.currentValue.length > 0 || state.currentRow.length > 0) {
    state.currentRow.push(state.currentValue);
    state.rows.push(state.currentRow);
  }

  return state.rows.filter((row) => row.some((value) => normalizeWhitespace(value).length > 0));
};
