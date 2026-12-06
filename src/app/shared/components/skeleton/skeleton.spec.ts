import { TestBed } from '@angular/core/testing';
import { Skeleton } from './skeleton';

// SPEC-organization-dashboard.md, επιλογή 6: placeholder όσο φορτώνουν δεδομένα.
describe('Skeleton', () => {
  async function render(inputs: Record<string, string> = {}) {
    await TestBed.configureTestingModule({ imports: [Skeleton] }).compileComponents();
    const fixture = TestBed.createComponent(Skeleton);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    await fixture.whenStable();
    return fixture.nativeElement.querySelector('[data-testid="skeleton"]') as HTMLElement;
  }

  it('renders a pulsing block that screen readers skip', async () => {
    const block = await render();

    expect(block.classList).toContain('animate-pulse');
    expect(block.getAttribute('aria-hidden')).toBe('true');
  });

  it('takes the full width and one line of height by default', async () => {
    const block = await render();

    expect(block.style.width).toBe('100%');
    expect(block.style.height).toBe('1rem');
  });

  it('uses the given width and height', async () => {
    const block = await render({ width: '6rem', height: '2.5rem' });

    expect(block.style.width).toBe('6rem');
    expect(block.style.height).toBe('2.5rem');
  });
});
