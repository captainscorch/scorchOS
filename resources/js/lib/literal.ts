/**
 * Reads the value a small JavaScript module exports by default: objects,
 * arrays, strings, numbers, booleans and null, with comments and trailing
 * commas. That is all skills.js needs, and it means the editor never has to
 * run what a visitor types.
 */

export class LiteralError extends Error {
    constructor(
        message: string,
        public readonly line: number,
        public readonly column: number,
    ) {
        super(message);
    }
}

export type Literal = string | number | boolean | null | Literal[] | { [key: string]: Literal };

export const parseDefaultExport = (source: string): Literal => {
    let position = 0;

    const fail = (message: string, at = position): never => {
        const before = source.slice(0, at).split('\n');

        throw new LiteralError(message, before.length, before[before.length - 1].length + 1);
    };

    const skip = () => {
        for (;;) {
            const rest = source.slice(position);
            const blank = /^(\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)/.exec(rest);

            if (!blank) {
                if (rest.startsWith('/*')) fail('This comment is never closed');

                return;
            }

            position += blank[0].length;
        }
    };

    const word = (): string | null => {
        const match = /^[A-Za-z_$][\w$]*/.exec(source.slice(position));

        if (!match) return null;

        position += match[0].length;

        return match[0];
    };

    const text = (): string => {
        const quote = source[position];
        const start = position++;
        let value = '';

        while (position < source.length && source[position] !== quote) {
            if (source[position] === '\n' && quote !== '`') fail('This text is never closed', start);

            if (source[position] === '\\') {
                position++;
                value += source[position] === 'n' ? '\n' : (source[position] ?? '');
            } else {
                value += source[position];
            }

            position++;
        }

        if (position >= source.length) fail('This text is never closed', start);

        position++;

        return value;
    };

    const value = (): Literal => {
        skip();

        const character = source[position];

        if (character === undefined) fail('A value is missing here');

        if (character === '{') {
            const start = position++;
            const result: { [key: string]: Literal } = {};

            for (;;) {
                skip();

                if (source[position] === '}') {
                    position++;

                    return result;
                }

                if (position >= source.length) fail('This { is never closed', start);

                const key = source[position] === '"' || source[position] === "'" ? text() : word();

                if (key === null) fail('A name is expected here');

                skip();

                if (source[position] !== ':') fail('A colon is expected after the name');

                position++;
                result[key as string] = value();
                skip();

                if (source[position] === ',') {
                    position++;
                } else if (source[position] !== '}') {
                    fail('A comma is missing between two entries');
                }
            }
        }

        if (character === '[') {
            const start = position++;
            const result: Literal[] = [];

            for (;;) {
                skip();

                if (source[position] === ']') {
                    position++;

                    return result;
                }

                if (position >= source.length) fail('This [ is never closed', start);

                result.push(value());
                skip();

                if (source[position] === ',') {
                    position++;
                } else if (source[position] !== ']') {
                    fail('A comma is missing between two entries');
                }
            }
        }

        if (character === '"' || character === "'" || character === '`') return text();

        const number = /^-?\d+(\.\d+)?/.exec(source.slice(position));

        if (number) {
            position += number[0].length;

            return Number(number[0]);
        }

        const start = position;
        const name = word();

        if (name === 'true') return true;
        if (name === 'false') return false;
        if (name === 'null') return null;

        return fail(name ? `"${name}" is not a value; text needs quotes` : `Unexpected "${character}"`, start);
    };

    skip();

    const start = position;

    if (word() !== 'export' || (skip(), word()) !== 'default') {
        fail('The file has to start with "export default"', start);
    }

    const result = value();

    skip();

    if (source[position] === ';') position++;

    skip();

    if (position < source.length) fail('Nothing may follow the exported value');

    return result;
};
