import '@testing-library/jest-dom';
import jestAxe from 'jest-axe';
import { TextDecoder, TextEncoder } from 'node:util';

globalThis.TextDecoder = TextDecoder;
globalThis.TextEncoder = TextEncoder;
expect.extend(jestAxe.toHaveNoViolations);
