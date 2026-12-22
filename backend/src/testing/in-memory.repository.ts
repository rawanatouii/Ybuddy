/**
 * Dépôt en mémoire pour les tests d'intégration sans base de données.
 * Il renvoie volontairement les entités COMPLÈTES, hash compris (pire cas) :
 * si une réponse HTTP est propre, c'est grâce aux projections, pas grâce à la base.
 */
export class InMemoryRepository {
  rows: any[] = [];
  private nextId = 1;

  constructor(private relations: (row: any) => Record<string, any> = () => ({})) {}

  private expand(row: any): any {
    return row ? { ...row, ...this.relations(row) } : null;
  }

  private matches(value: any, expected: any): boolean {
    if (expected === undefined) return true;
    if (expected && expected.constructor?.name === 'FindOperator') return expected.value.includes(value);
    if (Array.isArray(value)) return value.some((item) => this.matches(item, expected));
    if (expected && typeof expected === 'object') {
      return !!value && Object.entries(expected).every(([key, sub]) => this.matches(value[key], sub));
    }
    return value === expected;
  }

  create(data: any) {
    return { ...data };
  }

  async save(entity: any) {
    if (!entity.id) {
      entity.id = this.nextId++;
      entity.createdAt = entity.createdAt ?? new Date();
      this.rows.push(entity);
    } else {
      const row = this.rows.find((r) => r.id === entity.id);
      const computed = Object.keys(this.relations(row));
      for (const [key, value] of Object.entries(entity)) if (!computed.includes(key)) row[key] = value;
    }
    return entity;
  }

  async find(options: any = {}) {
    return this.rows.map((r) => this.expand(r)).filter((r) => this.matches(r, options.where ?? {}));
  }

  async findOne(options: any) {
    return (await this.find(options))[0] ?? null;
  }

  async update(id: number, data: any) {
    Object.assign(this.rows.find((r) => r.id === id), data);
  }

  async delete(id: number) {
    this.rows = this.rows.filter((r) => r.id !== id);
  }

  async deleteWhere(where: any) {
    this.rows = this.rows.filter((r) => !this.matches(this.expand(r), where));
  }

  async count(options: any = {}) {
    return (await this.find(options)).length;
  }
}
