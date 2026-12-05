#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/1a352e1793057d0cf0b9a87450c1e72fa780a275cac2c117761d3746d87eaac6/contract';
import startContract from '../../snapshots/1a352e1793057d0cf0b9a87450c1e72fa780a275cac2c117761d3746d87eaac6/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/3faa298653f2ae1ed6be3a6a6dad62885675bfaa2c900691a2a4e793b916a5ed/contract';
import endContract from '../../snapshots/3faa298653f2ae1ed6be3a6a6dad62885675bfaa2c900691a2a4e793b916a5ed/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  primaryKey,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'push_subscriptions',
        columns: [
          col('auth', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('endpoint', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('locale', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('p256dh', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('profileId', '"uuid"', {
            notNull: true,
            codecRef: { codecId: 'pg/uuid@1', typeParams: {} },
          }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'push_subscriptions_endpoint_847c8f4a',
            "length(endpoint) BETWEEN 8 AND 2000 AND endpoint LIKE 'https://%'",
          ),
          checkExpression(
            'push_subscriptions_keys_20c08523',
            'length(p256dh) BETWEEN 1 AND 200 AND length(auth) BETWEEN 1 AND 200',
          ),
          checkExpression('push_subscriptions_locale_ec21fe9e', "locale IN ('en', 'pt-BR')"),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'push_subscriptions',
        constraint: 'push_subscriptions_endpoint_key',
        columns: ['endpoint'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'push_subscriptions',
        index: 'push_subscriptions_profileId_idx_d9cdfcaf',
        columns: ['profileId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'push_subscriptions',
        foreignKey: {
          name: 'push_subscriptions_profileId_fkey',
          columns: ['profileId'],
          references: { schema: 'public', table: 'profiles', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'push_subscriptions' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
