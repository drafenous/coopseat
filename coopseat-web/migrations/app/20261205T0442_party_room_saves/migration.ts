#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/1a352e1793057d0cf0b9a87450c1e72fa780a275cac2c117761d3746d87eaac6/contract';
import endContract from '../../snapshots/1a352e1793057d0cf0b9a87450c1e72fa780a275cac2c117761d3746d87eaac6/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/4ceeb2c25f9ffd0c80c70b95d3b0d75279132c8aa788828fca2e2b606570a067/contract';
import startContract from '../../snapshots/4ceeb2c25f9ffd0c80c70b95d3b0d75279132c8aa788828fca2e2b606570a067/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'party_room_saves',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('favorite', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('notify', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('profileId', '"uuid"', {
            notNull: true,
            codecRef: { codecId: 'pg/uuid@1', typeParams: {} },
          }),
          col('roomId', '"uuid"', {
            notNull: true,
            codecRef: { codecId: 'pg/uuid@1', typeParams: {} },
          }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [
          primaryKey(['profileId', 'roomId']),
          checkExpression('party_room_saves_useful_97cc4cae', 'favorite OR notify'),
        ],
      }),
      this.createIndex({
        schema: 'public',
        table: 'party_room_saves',
        index: 'party_room_saves_profileId_idx_d9cdfcaf',
        columns: ['profileId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'party_room_saves',
        index: 'party_room_saves_roomId_idx_fe51d647',
        columns: ['roomId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'party_room_saves',
        foreignKey: {
          name: 'party_room_saves_profileId_fkey',
          columns: ['profileId'],
          references: { schema: 'public', table: 'profiles', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'party_room_saves',
        foreignKey: {
          name: 'party_room_saves_roomId_fkey',
          columns: ['roomId'],
          references: { schema: 'public', table: 'party_rooms', columns: ['ownerId'] },
          onDelete: 'cascade',
        },
      }),
      this.enableRowLevelSecurity({ schema: 'public', table: 'party_room_saves' }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
