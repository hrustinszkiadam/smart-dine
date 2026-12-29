import { describe, expect, it } from 'vitest';
import en from '../../messages/en.json';
import hu from '../../messages/hu.json';
import { describeMessages, placeholders } from './message-shape';

describe('message catalogs', () => {
  it('have the same keys and ICU placeholders in every language', () => {
    expect(describeMessages(hu)).toEqual(describeMessages(en));
  });

  it('finds placeholders inside plural branches but not branch texts', () => {
    expect(
      placeholders(
        '{name}: {count, plural, =0 {none} one {table} other {# at {time, time}}} <b>now</b>',
      ),
    ).toEqual(['<b>', 'count, plural', 'name', 'time, time']);
  });
});
