import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect, MatSelectChange } from '@angular/material/select';
import { MatOption } from '@angular/material/core';
import { MatButton } from '@angular/material/button';
import { TranslocoDirective } from '@jsverse/transloco';
import { RosterSeasonEntry, RosterSeasonMonth } from '../../../common/interfaces/payment';
import { Payments as PaymentsService } from '../../../shared/services/payment/payment';
import { PaymentsGrid, PaymentsGridCellActivated } from '../payments-grid/payments-grid';
import { PaymentFormDialog, PaymentFormDialogData } from '../payment-form-dialog/payment-form-dialog';
import { PaymentDetailDialog, PaymentDetailDialogData } from '../payment-detail-dialog/payment-detail-dialog';
import { defaultSeasonStartYear, seasonOptions, SeasonOption } from './season';
import { debounceTime, distinctUntilChanged, EMPTY, map } from 'rxjs';
import { SubscriptionsGrid } from '../subscriptions-grid/subscriptions-grid';
import { currentRole } from '../../../core/guards/current-role';

const SEASON_RANGE = 2;

@Component({
  selector: 'app-payments-container',
  imports: [
    MatFormField,
    MatLabel,
    MatInput,
    MatSelect,
    MatOption,
    MatButton,
    TranslocoDirective,
    PaymentsGrid,
    SubscriptionsGrid,
  ],
  templateUrl: './payments-container.html',
  styleUrl: './payments-container.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentsContainer {
  private readonly paymentsService = inject(PaymentsService);
  private readonly dialog = inject(MatDialog);

  private readonly today = new Date();

  // Ίδιο route για admin και οργανισμό, άλλο περιεχόμενο (SPEC-organizations-admin.md):
  // ο admin βλέπει τις συνδρομές των οργανισμών.
  protected readonly isAdmin = currentRole() === 'admin';

  readonly seasons: SeasonOption[] = seasonOptions(
    defaultSeasonStartYear(this.today),
    SEASON_RANGE,
  );

  readonly selectedSeasonStartYear = signal(defaultSeasonStartYear(this.today));
  readonly searchTerm = signal('');

  private readonly debouncedSearchTerm = toSignal(
    toObservable(this.searchTerm).pipe(
      debounceTime(300),
      map((term) => term.trim()),
      distinctUntilChanged(),
    ),
    { initialValue: '' },
  );

  readonly rosterSeasonResource = rxResource({
    params: () => ({
      year: this.selectedSeasonStartYear(),
      searchTerm: this.debouncedSearchTerm()
    }),
    // Το roster-season είναι μόνο του οργανισμού.
    stream: ({ params }) =>
      this.isAdmin ? EMPTY : this.paymentsService.getRosterSeason(params.year, params.searchTerm),
  });

  onSeasonChange(startYear: number): void {
    this.selectedSeasonStartYear.set(startYear);
  }

  protected onSeasonSelectionChange(event: MatSelectChange): void {
    this.onSeasonChange(event.value as number);
  }

  protected onSearchInput(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  protected onCellActivated(event: PaymentsGridCellActivated): void {
    if (event.month.status === 'unpaid') {
      this.openRecordDialog(event.athlete, event.month);
    } else {
      this.openDetailDialog(event.athlete, event.month);
    }
  }

  private openRecordDialog(athlete: RosterSeasonEntry, month: RosterSeasonMonth): void {
    const ref = this.dialog.open<PaymentFormDialog, PaymentFormDialogData>(PaymentFormDialog, {
      width: '700px',
      data: {
        athleteId: athlete.athleteId,
        athleteName: `${athlete.firstName} ${athlete.lastName}`,
        seasonStartYear: this.selectedSeasonStartYear(),
        initialMonth: month.month,
        initialYear: month.year,
        months: athlete.months,
      },
    });

    ref.afterClosed().subscribe((result) => {
      if (result?.success) this.rosterSeasonResource.reload();
    });
  }

  private openDetailDialog(athlete: RosterSeasonEntry, month: RosterSeasonMonth): void {
    const ref = this.dialog.open<PaymentDetailDialog, PaymentDetailDialogData>(
      PaymentDetailDialog,
      {
        width: '480px',
        data: {
          athleteId: athlete.athleteId,
          athleteName: `${athlete.firstName} ${athlete.lastName}`,
          month,
        },
      },
    );

    ref.afterClosed().subscribe((result) => {
      if (result?.changed) this.rosterSeasonResource.reload();
    });
  }
}
