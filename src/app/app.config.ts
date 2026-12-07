import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { ViewportScroller } from '@angular/common';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideTransloco } from '@jsverse/transloco';
import { provideNativeDateAdapter } from '@angular/material/core';

import { routes } from './app.routes';
import { TranslocoHttpLoader } from './core/config/transloco-loader';
import { httpInterceptor } from './core/interceptros/http-interceptor';
import { provideMatFormFieldDefaultConfig } from './core/providers/provide-mat-form-field-defualt-config';
import { provideTranslatedPaginatorIntl } from './core/providers/provide-paginator-intl';
import { ContentScroller } from './core/services/scroll/content-scroller';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Κορυφή σε κάθε πλοήγηση, ίδια θέση με το Back· το scroll γίνεται στο container του
    // layout μέσω του ContentScroller (SPEC-fixed-sidebar-scroll.md).
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
    ),
    { provide: ViewportScroller, useExisting: ContentScroller },
    provideHttpClient(withInterceptors([httpInterceptor])),
    provideNativeDateAdapter(),
    provideTransloco({
      config: {
        availableLangs: ['en', 'el'],
        defaultLang: 'en',
        fallbackLang: 'en',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: TranslocoHttpLoader,
    }),
    provideMatFormFieldDefaultConfig(),
    provideTranslatedPaginatorIntl(),
  ],
};
