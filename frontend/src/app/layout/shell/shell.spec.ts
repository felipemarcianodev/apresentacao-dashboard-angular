import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Shell } from './shell';

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class PaginaVazia {}

/** Simula a largura da tela: o menu se comporta diferente no celular e no desktop. */
function simularTela(larga: boolean): void {
  vi.spyOn(window, 'matchMedia').mockReturnValue({
    matches: larga,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  } as unknown as MediaQueryList);
}

describe('Shell', () => {
  beforeEach(() => {
    simularTela(false);
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([
          { path: 'ibge', component: PaginaVazia, data: { titulo: 'IBGE' } },
          { path: 'bcb', component: PaginaVazia, data: { titulo: 'Banco Central' } },
        ]),
      ],
    });
  });

  function montar() {
    const fixture = TestBed.createComponent(Shell);
    const html = fixture.nativeElement as HTMLElement;
    const botaoMenu = () => html.querySelector<HTMLButtonElement>('[aria-controls="menu-lateral"]')!;
    return { fixture, html, botaoMenu, router: TestBed.inject(Router) };
  }

  it('mostra o título da rota na barra superior', async () => {
    const { fixture, html, router } = montar();
    await router.navigateByUrl('/bcb');
    await fixture.whenStable();
    expect(html.querySelector('h1')!.textContent!.trim()).toBe('Banco Central');
  });

  it('não fecha o menu aberto antes de a navegação inicial terminar', async () => {
    const { fixture, botaoMenu, router } = montar();
    await fixture.whenStable();
    botaoMenu().click();
    // Primeira navegação do app (id 1), terminando com o menu já aberto.
    await router.navigateByUrl('/ibge');
    await fixture.whenStable();
    expect(router.navigated).toBe(true);
    expect(botaoMenu().getAttribute('aria-expanded')).toBe('true');
  });

  it('fecha o menu quando a pessoa navega depois', async () => {
    const { fixture, botaoMenu, router } = montar();
    await router.navigateByUrl('/ibge');
    await fixture.whenStable();
    botaoMenu().click();
    await fixture.whenStable();
    expect(botaoMenu().getAttribute('aria-expanded')).toBe('true');
    await router.navigateByUrl('/bcb');
    await fixture.whenStable();
    expect(botaoMenu().getAttribute('aria-expanded')).toBe('false');
  });

  it('lista os outros projetos com link externo seguro', async () => {
    const { fixture, html } = montar();
    await fixture.whenStable();
    const links = [...html.querySelectorAll<HTMLAnchorElement>('[aria-labelledby="titulo-outros-projetos"] a')];
    expect(links.map((link) => link.href)).toEqual([
      'https://planuz.com/',
      'https://felipemarcianodev.com/',
      'https://blog.felipemarcianodev.com/',
    ]);
    for (const link of links) {
      expect(link.target).toBe('_blank');
      expect(link.rel).toBe('noopener noreferrer');
    }
  });

  it('mostra a versão no rodapé da barra lateral, ligada à tag do GitHub', async () => {
    const { fixture, html } = montar();
    await fixture.whenStable();
    const versao = html.querySelector<HTMLAnchorElement>('aside footer a[href*="/tree/"]')!;
    expect(versao.textContent!.trim()).toMatch(/^v\d+\.\d+\.\d+$/);
    expect(versao.href).toContain(`/tree/${versao.textContent!.trim()}`);
    // WCAG 2.5.3 (axe label-content-name-mismatch): o nome acessível começa pelo texto visível.
    expect(versao.getAttribute('aria-label')!.startsWith(versao.textContent!.trim())).toBe(true);
  });

  it('no desktop, o menu recolhe a barra para os ícones e expande de volta', async () => {
    vi.mocked(window.matchMedia).mockReturnValue({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    } as unknown as MediaQueryList);
    const { fixture, html, botaoMenu, router } = montar();
    await router.navigateByUrl('/ibge');
    await fixture.whenStable();
    const barra = html.querySelector('aside')!;
    expect(botaoMenu().getAttribute('aria-expanded')).toBe('true');
    expect(barra.classList).toContain('w-64');

    botaoMenu().click();
    await fixture.whenStable();
    expect(botaoMenu().getAttribute('aria-expanded')).toBe('false');
    expect(barra.classList).toContain('w-16');
    const link = html.querySelector<HTMLAnchorElement>('nav a[href="/ibge"]')!;
    expect(link.title).toBe('IBGE');
    expect(link.querySelector('span')!.classList).toContain('sr-only');

    botaoMenu().click();
    await fixture.whenStable();
    expect(barra.classList).toContain('w-64');
  });

  it('no celular, a barra fechada fica inert e deixa de ser inert ao abrir a gaveta', async () => {
    const { fixture, html, botaoMenu, router } = montar();
    await router.navigateByUrl('/ibge');
    await fixture.whenStable();
    const barra = html.querySelector('aside')!;
    expect(barra.hasAttribute('inert')).toBe(true);
    botaoMenu().click();
    await fixture.whenStable();
    expect(barra.hasAttribute('inert')).toBe(false);
  });
});
