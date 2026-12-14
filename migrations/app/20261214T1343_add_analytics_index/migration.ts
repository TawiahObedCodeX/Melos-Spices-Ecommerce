#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/60e83da19d6cea8abd444cf5b987776b789daa77e3379ac84f3c1d385250510b/contract';
import endContract from '../../snapshots/60e83da19d6cea8abd444cf5b987776b789daa77e3379ac84f3c1d385250510b/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/e6faffa3fb22b96a1dc294ae6a0976cc734f447bee42e2c65d0334b2372bebdc/contract';
import startContract from '../../snapshots/e6faffa3fb22b96a1dc294ae6a0976cc734f447bee42e2c65d0334b2372bebdc/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createIndex({
        schema: 'public',
        table: 'Order',
        index: 'Order_paymentStatus_paidAt_idx',
        columns: ['paymentStatus', 'paidAt'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
