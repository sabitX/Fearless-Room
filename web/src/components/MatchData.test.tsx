// @vitest-environment jsdom
// Loading match data from a link is local until Load is explicitly pressed.

import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { LINK_HELP } from '../lib/dataLink';
import { MatchDataDialog } from './MatchData';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function () {
    this.setAttribute('open', '');
  };
});
afterEach(cleanup);

function setup() {
  render(
    <MatchDataDialog
      open
      onClose={() => {}}
      source="demo"
      facts={{ games: 0, series: 0, leagues: [], firstDate: '', lastDate: '' }}
      loaded={null}
      confirmReplace={() => true}
    />,
  );
  return {
    input: screen.getByRole('textbox', { name: 'Or load from a link' }),
    load: screen.getByRole('button', { name: 'Load' }) as HTMLButtonElement,
  };
}

describe('MatchData link form', () => {
  it('keeps Load disabled and explains each invalid or empty value', () => {
    const { input, load } = setup();
    expect(load.disabled).toBe(true);
    expect(screen.getByText(LINK_HELP)).toBeTruthy();

    for (const [value, reason] of [
      ['github.com/a/b', 'This is not a full web link. Paste one that starts with https://'],
      ['http://github.com/a/b', 'Only secure links are accepted: the link must start with https://'],
      ['https://github.com/a', 'Paste the link of a GitHub repository, for example https://github.com/owner/repository'],
      ['https://example.org/data/', 'Outside GitHub, the link must end in series.csv or stats.json.'],
      ['https://user:pass@github.com/a/b', 'Links with a user name or password in them are not accepted.'],
      ['https://github.com/a/b/tree/main/..%2F..%2Fc%2Fd', 'This GitHub link is not accepted. Open the folder on GitHub and copy its link.'],
    ]) {
      fireEvent.change(input, { target: { value } });
      expect(load.disabled).toBe(true);
      expect(screen.getByText(reason)).toBeTruthy();
    }
  });

  it('enables Load and shows the repository when given a valid GitHub link', () => {
    const { input, load } = setup();
    fireEvent.change(input, { target: { value: 'https://github.com/a/b' } });

    expect(load.disabled).toBe(false);
    expect(screen.getByText('Ready to load from github.com/a/b.')).toBeTruthy();
  });

  it('keeps the form open and Load disabled for malformed URL encoding', () => {
    const { input, load } = setup();
    fireEvent.change(input, { target: { value: 'https://example.org/a%' } });

    expect(screen.getByRole('textbox', { name: 'Or load from a link' })).toBeTruthy();
    expect(load.disabled).toBe(true);
    expect(screen.getByText('This link has a mistake near a % sign. Copy it again from your browser.')).toBeTruthy();
  });
});