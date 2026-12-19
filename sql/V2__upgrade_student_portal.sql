-- ============================================================================
-- AMC ENGINEERING COLLEGE — STUDENT ACADEMIC PORTAL
-- MySQL 8 Migration Script: V2__upgrade_student_portal.sql
-- Target Database: student_record_db
--
-- SAFETY NOTES:
--   * Preserves all existing tables and records:
--     teachers, students, courses, student_courses, marks, semesters
--   * Uses idempotent IF NOT EXISTS / conditional column upgrades where supported
--   * Does NOT delete or truncate any existing student records
-- ============================================================================

USE student_record_db;

-- 1. Extend existing `students` table with academic profile metadata
-- (Run only the ALTER clauses for columns not already present in your schema)
ALTER TABLE students
    ADD COLUMN IF NOT EXISTS email VARCHAR(120) NULL,
    ADD COLUMN IF NOT EXISTS admission_number VARCHAR(40) NULL,
    ADD COLUMN IF NOT EXISTS admission_date DATE NULL,
    ADD COLUMN IF NOT EXISTS academic_year VARCHAR(20) NOT NULL DEFAULT '2025-26',
    ADD COLUMN IF NOT EXISTS department VARCHAR(100) NOT NULL DEFAULT 'Computer Science & Engineering',
    ADD COLUMN IF NOT EXISTS section VARCHAR(10) NOT NULL DEFAULT 'A',
    ADD COLUMN IF NOT EXISTS current_semester INT NOT NULL DEFAULT 6,
    ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(255) NULL;

-- 2. Extend existing `marks` table to store Internal, Assignment, and External separately
ALTER TABLE marks
    ADD COLUMN IF NOT EXISTS internal_marks DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS assignment_marks DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS external_marks DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS maximum_marks DECIMAL(5,2) NOT NULL DEFAULT 100.00,
    ADD COLUMN IF NOT EXISTS grade VARCHAR(4) NULL,
    ADD COLUMN IF NOT EXISTS grade_point DECIMAL(3,1) NULL,
    ADD COLUMN IF NOT EXISTS result_status ENUM('PASS','FAIL','ABSENT','PENDING') NOT NULL DEFAULT 'PASS';

-- 3. Add `attendance` table
CREATE TABLE IF NOT EXISTS attendance (
    attendance_id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    course_id INT NOT NULL,
    semester_id INT NOT NULL,
    total_classes INT NOT NULL DEFAULT 0,
    attended_classes INT NOT NULL DEFAULT 0,
    attendance_percentage DECIMAL(5,2) GENERATED ALWAYS AS (
        CASE WHEN total_classes > 0
             THEN ROUND((attended_classes / total_classes) * 100, 2)
             ELSE 0.00
        END
    ) STORED,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_attendance_student_course_sem UNIQUE (student_id, course_id, semester_id),
    CONSTRAINT chk_attended_lte_total CHECK (attended_classes >= 0 AND attended_classes <= total_classes),
    CONSTRAINT fk_attendance_student FOREIGN KEY (student_id)
        REFERENCES students(student_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_attendance_course FOREIGN KEY (course_id)
        REFERENCES courses(course_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_attendance_semester FOREIGN KEY (semester_id)
        REFERENCES semesters(semester_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_attendance_student_sem ON attendance (student_id, semester_id);
CREATE INDEX idx_attendance_course_sem ON attendance (course_id, semester_id);

-- 4. Add `assignments` table
CREATE TABLE IF NOT EXISTS assignments (
    assignment_id INT AUTO_INCREMENT PRIMARY KEY,
    course_id INT NOT NULL,
    semester_id INT NOT NULL,
    title VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    assigned_date DATE NOT NULL,
    due_date DATE NOT NULL,
    maximum_marks DECIMAL(5,2) NOT NULL DEFAULT 20.00,
    created_by_teacher_id INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_assignments_course FOREIGN KEY (course_id)
        REFERENCES courses(course_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_assignments_semester FOREIGN KEY (semester_id)
        REFERENCES semesters(semester_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_assignments_teacher FOREIGN KEY (created_by_teacher_id)
        REFERENCES teachers(teacher_id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_assignments_course_sem ON assignments (course_id, semester_id);
CREATE INDEX idx_assignments_due_date ON assignments (due_date);

-- 5. Add `student_assignments` table
CREATE TABLE IF NOT EXISTS student_assignments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    assignment_id INT NOT NULL,
    student_id INT NOT NULL,
    submission_status ENUM('PENDING','SUBMITTED','OVERDUE','EVALUATED') NOT NULL DEFAULT 'PENDING',
    marks_obtained DECIMAL(5,2) NULL,
    feedback TEXT NULL,
    file_name VARCHAR(255) NULL,
    file_path VARCHAR(500) NULL,
    submitted_at DATETIME NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_assignment UNIQUE (assignment_id, student_id),
    CONSTRAINT fk_sa_assignment FOREIGN KEY (assignment_id)
        REFERENCES assignments(assignment_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_sa_student FOREIGN KEY (student_id)
        REFERENCES students(student_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_sa_student_status ON student_assignments (student_id, submission_status);

-- 6. Useful reporting view for Student Dashboard KPIs
CREATE OR REPLACE VIEW v_student_attendance_summary AS
SELECT
    a.student_id,
    a.semester_id,
    SUM(a.total_classes) AS total_classes,
    SUM(a.attended_classes) AS attended_classes,
    SUM(a.total_classes - a.attended_classes) AS absent_classes,
    CASE
        WHEN SUM(a.total_classes) > 0
            THEN ROUND((SUM(a.attended_classes) / SUM(a.total_classes)) * 100, 2)
        ELSE 0.00
    END AS overall_percentage,
    CASE
        WHEN SUM(a.total_classes) = 0 THEN 'No Data'
        WHEN (SUM(a.attended_classes) / SUM(a.total_classes)) * 100 >= 85 THEN 'Good'
        WHEN (SUM(a.attended_classes) / SUM(a.total_classes)) * 100 >= 75 THEN 'Average'
        ELSE 'Attendance Shortage'
    END AS attendance_status
FROM attendance a
GROUP BY a.student_id, a.semester_id;

-- 7. Sample backfill query (optional — keeps existing marks intact)
-- UPDATE marks
-- SET internal_marks = ROUND(total_marks * 0.30, 2),
--     assignment_marks = ROUND(total_marks * 0.20, 2),
--     external_marks = total_marks - ROUND(total_marks * 0.30, 2) - ROUND(total_marks * 0.20, 2)
-- WHERE internal_marks = 0 AND assignment_marks = 0 AND external_marks = 0 AND total_marks > 0;
