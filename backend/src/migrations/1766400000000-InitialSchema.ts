import { MigrationInterface, QueryRunner } from 'typeorm';

/** Schéma v1.2.0 : remplace synchronize:true en production. */
export class InitialSchema1766400000000 implements MigrationInterface {
  name = 'InitialSchema1766400000000';

  async up(q: QueryRunner): Promise<void> {
    const opts = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4';
    await q.query(`CREATE TABLE users (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      password VARCHAR(255) NOT NULL,
      role ENUM('ADMIN','COACH','CLIENT') NOT NULL DEFAULT 'CLIENT',
      slug VARCHAR(255) NOT NULL,
      publicProfileName VARCHAR(255) NOT NULL,
      name VARCHAR(255) NULL,
      isVerified TINYINT NOT NULL DEFAULT 0,
      verificationTokenHash VARCHAR(255) NULL,
      verificationExpiresAt DATETIME NULL,
      createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
      UNIQUE KEY UQ_users_email (email),
      UNIQUE KEY UQ_users_slug (slug)
    ) ${opts}`);
    await q.query(`CREATE TABLE clients (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      age INT NULL,
      height FLOAT NULL,
      weight FLOAT NULL,
      goal VARCHAR(255) NULL,
      work VARCHAR(255) NULL,
      diseases VARCHAR(255) NULL,
      injuries VARCHAR(255) NULL,
      activityLevel VARCHAR(255) NULL,
      diet VARCHAR(255) NULL,
      workoutFrequency INT NULL,
      healthConsentAt DATETIME NULL,
      userId INT NULL,
      UNIQUE KEY UQ_clients_user (userId),
      CONSTRAINT FK_clients_user FOREIGN KEY (userId) REFERENCES users (id)
    ) ${opts}`);
    await q.query(`CREATE TABLE exercises (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      muscleGroup ENUM('chest','back','shoulders','arms','legs','glutes','core','cardio','full_body') NOT NULL,
      gifUrl VARCHAR(255) NULL,
      videoUrl VARCHAR(255) NULL,
      description TEXT NULL,
      instructions TEXT NULL,
      UNIQUE KEY UQ_exercises_name (name)
    ) ${opts}`);
    await q.query(`CREATE TABLE requests (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
      createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
      clientId INT NULL,
      coachId INT NULL,
      CONSTRAINT FK_requests_client FOREIGN KEY (clientId) REFERENCES clients (id),
      CONSTRAINT FK_requests_coach FOREIGN KEY (coachId) REFERENCES users (id)
    ) ${opts}`);
    await q.query(`CREATE TABLE programs (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      startDate DATETIME NULL,
      duration VARCHAR(255) NULL,
      sent TINYINT NOT NULL DEFAULT 0,
      createdAt DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
      clientId INT NULL,
      coachId INT NULL,
      CONSTRAINT FK_programs_client FOREIGN KEY (clientId) REFERENCES clients (id),
      CONSTRAINT FK_programs_coach FOREIGN KEY (coachId) REFERENCES users (id)
    ) ${opts}`);
    await q.query(`CREATE TABLE program_days (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      dayNumber INT NOT NULL,
      type ENUM('workout','rest') NOT NULL DEFAULT 'workout',
      programId INT NULL,
      CONSTRAINT FK_days_program FOREIGN KEY (programId) REFERENCES programs (id) ON DELETE CASCADE
    ) ${opts}`);
    await q.query(`CREATE TABLE program_exercises (
      id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
      sets INT NOT NULL DEFAULT 3,
      reps INT NOT NULL DEFAULT 10,
      programDayId INT NULL,
      exerciseId INT NULL,
      CONSTRAINT FK_pe_day FOREIGN KEY (programDayId) REFERENCES program_days (id) ON DELETE CASCADE,
      CONSTRAINT FK_pe_exercise FOREIGN KEY (exerciseId) REFERENCES exercises (id)
    ) ${opts}`);
  }

  async down(q: QueryRunner): Promise<void> {
    for (const table of ['program_exercises', 'program_days', 'programs', 'requests', 'exercises', 'clients', 'users']) {
      await q.query(`DROP TABLE ${table}`);
    }
  }
}
