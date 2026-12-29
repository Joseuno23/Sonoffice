import { Injectable } from '@nestjs/common';
import { RowDataPacket } from 'mysql2';
import { DbService } from '../db/db.service';
import { FinancialTaxParameterName, FinancialTaxParameterValues } from './financial-tax-parameters.types';

interface SysParameterColumnRow extends RowDataPacket { columnName: string; }
interface SysParameterRow extends RowDataPacket { parameterKey: string | null; parameterValue: string | number | null; }
interface ScopedParameterRow extends RowDataPacket { parameterName: string | null; parameterValue: string | number | null; }
interface LegacyTaxColumnsRow extends RowDataPacket {
  ivaValue: string | number | null;
  spaValue: string | number | null;
  ivaSpaValue: string | number | null;
}

interface SysParameterSchema {
  keyColumn: string;
  valueColumn: string;
}

// sys_parameter schema is legacy-dependent, so inspect known key/value column names
// and match known financial-tax parameter keys after accent/case/separator normalization.
const KEY_COLUMNS = ['par_nombre', 'par_name', 'parametro', 'parameter', 'nombre', 'name', 'clave', 'key', 'codigo', 'code'];
const VALUE_COLUMNS = ['par_valor', 'par_value', 'valor', 'value'];

const PARAMETER_KEYS: Record<FinancialTaxParameterName, string[]> = {
  iva: ['iva', 'default_iva', 'psex_iva', 'presupuesto_iva', 'presup_prode_iva'],
  spa: ['spa', 'default_spa', 'psex_spa', 'presupuesto_spa', 'presup_prode_spa'],
  ivaSpa: ['iva_spa', 'ivaspa', 'default_iva_spa', 'default_ivaspa', 'psex_ivaspa', 'presupuesto_iva_spa', 'presup_prode_ivaspa'],
  specialSpa: ['special_spa', 'spa_especial', 'psex_special_spa', 'psex_spa_especial', 'presupuesto_special_spa', 'presup_prode_special_spa'],
};

@Injectable()
export class FinancialTaxParametersRepository {
  private schemaPromise?: Promise<SysParameterSchema | null>;
  private scopedTablePromise?: Promise<boolean>;

  constructor(private readonly db: DbService) {}

  async values(): Promise<Partial<Record<FinancialTaxParameterName, number>>> {
    const schema = await this.schema();
    if (!schema) return this.valuesFromLegacyColumns();

    try {
      const rows = await this.db.execute<SysParameterRow[]>(
        `SELECT ${this.identifier(schema.keyColumn)} AS parameterKey, ${this.identifier(schema.valueColumn)} AS parameterValue FROM sys_parameter`,
      );
      // Retain the unscoped behavior used by existing Externa/Interna defaults.
      // Ambiguity rejection belongs only to the scoped Avisos flow.
      return this.mapRows(rows);
    } catch (error) {
      console.warn('Unable to load financial tax defaults from sys_parameter', error);
      return {};
    }
  }

  async valuesForScope(scope: string): Promise<FinancialTaxParameterValues> {
    let scopedValues: FinancialTaxParameterValues = {};
    if (await this.hasScopedTable()) {
      const scopedRows = await this.db.execute<ScopedParameterRow[]>(
        'SELECT parameter_name AS parameterName, parameter_value AS parameterValue FROM sys_parameter_scoped WHERE module_code = ?',
        [scope],
      );
      scopedValues = this.mapRows(scopedRows.map((row) => ({
        parameterKey: row.parameterName,
        parameterValue: row.parameterValue,
      })), undefined, true);
    }

    const schema = await this.schema();
    if (!schema) return { ...this.valuesFromLegacyColumns(), ...scopedValues };

    const rows = await this.db.execute<SysParameterRow[]>(
      `SELECT ${this.identifier(schema.keyColumn)} AS parameterKey, ${this.identifier(schema.valueColumn)} AS parameterValue FROM sys_parameter`,
    );
    const legacyValues = this.mapRows(rows, undefined, true);
    return { ...legacyValues, ...scopedValues };
  }

  async rulesForScope(scope: string): Promise<{ specialSpaClientId?: number; specialSpaServiceIds?: number[] }> {
    if (await this.hasScopedTable()) {
      const scopedRows = await this.db.execute<ScopedParameterRow[]>(
        'SELECT parameter_name AS parameterName, parameter_value AS parameterValue FROM sys_parameter_scoped WHERE module_code = ?',
        [scope],
      );
      const scopedRules = this.rulesFromRows(scopedRows.map((row) => ({
        parameterKey: row.parameterName,
        parameterValue: row.parameterValue,
      })), scope, true);
      if (scopedRules.specialSpaClientId !== undefined || scopedRules.specialSpaServiceIds !== undefined) return scopedRules;
    }

    const schema = await this.schema();
    if (!schema) return {};
    const rows = await this.db.execute<SysParameterRow[]>(`SELECT ${this.identifier(schema.keyColumn)} AS parameterKey, ${this.identifier(schema.valueColumn)} AS parameterValue FROM sys_parameter`);
    return this.rulesFromRows(rows, scope);
  }

  private async hasScopedTable(): Promise<boolean> {
    if (!this.scopedTablePromise) {
      this.scopedTablePromise = this.db.execute<RowDataPacket[]>(
        "SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sys_parameter_scoped' LIMIT 1",
      ).then((rows) => rows.length > 0).catch((error) => {
        console.warn('Unable to inspect scoped parameter schema', error);
        return false;
      });
    }
    return this.scopedTablePromise;
  }

  private rulesFromRows(rows: Array<{ parameterKey: string | null; parameterValue: string | number | null }>, scope: string, allowDirectNames = false): { specialSpaClientId?: number; specialSpaServiceIds?: number[] } {
    const normalized = (key: string) => this.normalizeKey(`${scope}_${key}`);
    const result: { specialSpaClientId?: number; specialSpaServiceIds?: number[] } = {};
    for (const row of rows) {
      const key = this.normalizeKey(row.parameterKey);
      const value = String(row.parameterValue ?? '');
      if ((allowDirectNames && key === this.normalizeKey('special_spa_client_id')) || key === normalized('special_spa_client_id') || key === this.normalizeKey(`presup_${scope}_special_spa_client_id`)) {
        const n = Number(value); if (Number.isInteger(n) && n > 0) result.specialSpaClientId = n;
      }
      if ((allowDirectNames && key === this.normalizeKey('special_spa_service_ids')) || key === normalized('special_spa_service_ids') || key === this.normalizeKey(`presup_${scope}_special_spa_service_ids`)) {
        const ids = value.split(',').map((v) => Number(v.trim())).filter((v) => Number.isInteger(v) && v > 0); if (ids.length) result.specialSpaServiceIds = ids;
      }
    }
    return result;
  }

  private async schema(): Promise<SysParameterSchema | null> {
    if (!this.schemaPromise) this.schemaPromise = this.loadSchema();
    return this.schemaPromise;
  }

  private async loadSchema(): Promise<SysParameterSchema | null> {
    try {
      const rows = await this.db.execute<SysParameterColumnRow[]>(
        `SELECT COLUMN_NAME AS columnName FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'sys_parameter'`,
      );
      const columns = new Set(rows.map((row) => String(row.columnName).toLowerCase()));
      const keyColumn = KEY_COLUMNS.find((column) => columns.has(column));
      const valueColumn = VALUE_COLUMNS.find((column) => columns.has(column));
      return keyColumn && valueColumn ? { keyColumn, valueColumn } : null;
    } catch (error) {
      console.warn('Unable to inspect sys_parameter schema for financial tax defaults', error);
      return null;
    }
  }

  private mapRows(rows: Array<{ parameterKey: string | null; parameterValue: string | number | null }>, scope?: string, rejectDuplicates = false): FinancialTaxParameterValues {
    const values: Partial<Record<FinancialTaxParameterName, number>> = {};
    const lookup = new Map<string, FinancialTaxParameterName>();

    for (const [name, keys] of Object.entries(PARAMETER_KEYS) as [FinancialTaxParameterName, string[]][]) {
      const scopedKeys = scope
        ? keys.flatMap((key) => [`${scope}_${key}`, `presup_${scope}_${key}`])
        : keys;
      for (const key of scopedKeys) lookup.set(this.normalizeKey(key), name);
    }

    for (const row of rows) {
      const name = lookup.get(this.normalizeKey(row.parameterKey));
      if (!name) continue;
      const value = Number(row.parameterValue);
      if (!Number.isFinite(value)) continue;
      if (values[name] !== undefined) {
        if (rejectDuplicates) {
          throw new Error(`Configuración financiera ambigua para ${name}`);
        }
        // Preserve the legacy unscoped behavior: the first valid alias wins.
        continue;
      }
      values[name] = value;
    }

    return values;
  }

  private async valuesFromLegacyColumns(): Promise<FinancialTaxParameterValues> {
    try {
      const rows = await this.db.execute<LegacyTaxColumnsRow[]>(
        'SELECT iva AS ivaValue, spa AS spaValue, ivaspa AS ivaSpaValue FROM sys_parameter',
      );
      const row = rows[0];
      if (!row) return {};
      const values: FinancialTaxParameterValues = {};
      for (const [name, raw] of [
        ['iva', row.ivaValue],
        ['spa', row.spaValue],
        ['ivaSpa', row.ivaSpaValue],
      ] as const) {
        const value = Number(raw);
        if (Number.isFinite(value)) values[name] = value;
      }
      return values;
    } catch (error) {
      console.warn('Unable to load column-based financial tax defaults from sys_parameter', error);
      return {};
    }
  }

  private normalizeKey(value: unknown): string {
    return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  private identifier(value: string): string {
    return `\`${value.replace(/`/g, '``')}\``;
  }
}
