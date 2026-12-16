import { TestBed } from '@angular/core/testing';

import { Session } from './session';

const KEY = 'CS_ACADEMY_ORGANIZATION';

describe('Session', () => {
  afterEach(() => localStorage.removeItem(KEY));

  it('starts with the organization stored in localStorage', () => {
    localStorage.setItem(KEY, JSON.stringify({ id: 7, name: 'A' }));

    const session = TestBed.inject(Session);

    expect(session.organization()).toEqual({ id: 7, name: 'A' });
  });

  it('starts with null when nothing is stored', () => {
    expect(TestBed.inject(Session).organization()).toBeNull();
  });

  it('setOrganization() updates the signal and localStorage', () => {
    const session = TestBed.inject(Session);

    session.setOrganization({ id: 9, name: 'B' } as never);

    expect(session.organization()).toEqual({ id: 9, name: 'B' });
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ id: 9, name: 'B' });
  });

  it('clear() resets the signal and removes it from localStorage', () => {
    localStorage.setItem(KEY, JSON.stringify({ id: 7 }));
    const session = TestBed.inject(Session);

    session.clear();

    expect(session.organization()).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  // SPEC-token-revocation.md
  it('clear() also removes the token, and keeps the theme and the sidebar state', () => {
    localStorage.setItem('CS_ACADEMY_TOKEN', JSON.stringify('t'));
    localStorage.setItem('CS_ACADEMY_THEME', JSON.stringify('dark'));
    localStorage.setItem('CS_ACADEMY_SIDEBAR_COLLAPSED', 'true');

    TestBed.inject(Session).clear();

    expect(localStorage.getItem('CS_ACADEMY_TOKEN')).toBeNull();
    expect(localStorage.getItem('CS_ACADEMY_THEME')).toBe(JSON.stringify('dark'));
    expect(localStorage.getItem('CS_ACADEMY_SIDEBAR_COLLAPSED')).toBe('true');
    localStorage.removeItem('CS_ACADEMY_THEME');
    localStorage.removeItem('CS_ACADEMY_SIDEBAR_COLLAPSED');
  });
});
