import { MigrationInterface, QueryRunner } from 'typeorm';

/** v1.3.0 : versions de programme, titres des jours, demandes de modification. */
export class ProgramVersions1766880000000 implements MigrationInterface {
  name = 'ProgramVersions1766880000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE programs
      ADD COLUMN version INT NOT NULL DEFAULT 1,
      ADD COLUMN previousId INT NULL,
      ADD COLUMN archived TINYINT NOT NULL DEFAULT 0`);
    await q.query('ALTER TABLE program_days ADD COLUMN title VARCHAR(60) NULL');
    await q.query(`CREATE TABLE program_change_requests (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      reason ENUM('too_hard','too_easy','pain','replace_exercise','schedule','other') NOT NULL,
      dayNumber INT NULL,
      message TEXT NOT NULL,
      status ENUM('pending','done') NOT NULL DEFAULT 'pending',
      createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
      programId INT NULL,
      CONSTRAINT FK_change_program FOREIGN KEY (programId) REFERENCES programs (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE program_change_requests');
    await q.query('ALTER TABLE program_days DROP COLUMN title');
    await q.query('ALTER TABLE programs DROP COLUMN version, DROP COLUMN previousId, DROP COLUMN archived');
  }
}
