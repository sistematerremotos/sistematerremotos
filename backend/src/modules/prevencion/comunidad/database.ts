import {
  Injectable,
  BadRequestException,
  ConflictException,
} from "@nestjs/common";
import { DataSource, QueryRunner } from "typeorm";
import type { QueryResultRow } from "pg";

// Mantiene los identificadores del contrato frontend como texto (los nativos son INT).
function normalize(value: any): any {
  if (value instanceof Date) return value;
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, val]) => [
        key,
        ["id", "zoneId", "authorId", "userId"].includes(key) && val !== null
          ? String(val)
          : normalize(val),
      ]),
    );
  return value;
}
/** Reutiliza el pool de TypeORM. La transacción bloquea cupos en la misma conexión. */
@Injectable()
export class Database {
  constructor(private readonly db: DataSource) {}
  private async execute<T extends QueryResultRow = QueryResultRow>(
    runner: QueryRunner,
    sql: string,
    values: any[] = [],
  ): Promise<{ rows: T[]; rowCount: number }> {
    try {
      const result = await runner.query(sql, values, true);
      return {
        rows: normalize(result.records || []),
        rowCount: result.affected ?? result.records?.length ?? 0,
      };
    } catch (error) {
      if (error.code === "23503" || error.code === "23514")
        throw new BadRequestException("Revisa la zona y los datos enviados.");
      if (error.code === "23505")
        throw new ConflictException("El registro ya existe.");
      throw error;
    }
  }
  async query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    values: any[] = [],
  ) {
    const runner = this.db.createQueryRunner();
    await runner.connect();
    try {
      await runner.startTransaction();
      await runner.query(
        "SET LOCAL search_path TO prevencion_comunidad,public",
      );
      const result = await this.execute<T>(runner, sql, values);
      await runner.commitTransaction();
      return result;
    } catch (error) {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      throw error;
    } finally {
      await runner.release();
    }
  }
  async transaction<T>(
    work: (client: {
      query: (
        sql: string,
        values?: any[],
      ) => Promise<{ rows: any[]; rowCount: number }>;
    }) => Promise<T>,
  ): Promise<T> {
    const runner = this.db.createQueryRunner();
    await runner.connect();
    try {
      await runner.startTransaction();
      await runner.query(
        "SET LOCAL search_path TO prevencion_comunidad,public",
      );
      const result = await work({
        query: (sql, values) => this.execute(runner, sql, values),
      });
      await runner.commitTransaction();
      return result;
    } catch (error) {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      throw error;
    } finally {
      await runner.release();
    }
  }
}
