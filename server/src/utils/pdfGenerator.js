import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Normalizes text to ASCII-safe WinAnsi characters for standard Type1 Helvetica fonts
 * and escapes PDF literal string delimiters.
 */
function toPdfAscii(text) {
  return String(text || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function escapePdfString(text) {
  return toPdfAscii(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text, maxChars) {
  const clean = toPdfAscii(text).trim();
  if (!clean) return [''];
  const words = clean.split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates a valid multi-page PDF 1.4 Buffer with clean typography and accurate xref offsets.
 */
export function buildStudyGuidePdfBuffer({
  title,
  subtitle = 'Capacity Connect LMS - DBMS Study Material',
  courseName = 'Database Management Systems (DBMS)',
  author = 'Faculty Curriculum Team',
  sections = [],
}) {
  const PAGE_W = 612;
  const PAGE_H = 792;
  const MARGIN_X = 52;
  const BOTTOM_Y = 58;

  const pages = [];
  let ops = [];
  let cursorY = PAGE_H - 54;

  const pushPage = () => {
    if (ops.length > 0) {
      pages.push(ops.join('\n'));
      ops = [];
    }
    cursorY = PAGE_H - 58;
  };

  const ensureSpace = (neededHeight) => {
    if (cursorY - neededHeight < BOTTOM_Y) {
      pushPage();
    }
  };

  const drawText = (x, y, text, font = 'F1', size = 10.5, rgb = '0.12 0.16 0.24') => {
    ops.push(`BT /${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x} ${y} Tm (${escapePdfString(text)}) Tj ET`);
  };

  const drawRule = (y, rgb = '0.82 0.85 0.90', width = 0.75) => {
    ops.push(`q ${width} w ${rgb} RG ${MARGIN_X} ${y} m ${PAGE_W - MARGIN_X} ${y} l S Q`);
  };

  // Header Banner on Page 1
  ops.push(`q 0.19 0.22 0.45 rg ${MARGIN_X} ${PAGE_H - 122} ${PAGE_W - MARGIN_X * 2} 76 re f Q`);
  drawText(MARGIN_X + 16, PAGE_H - 68, subtitle.toUpperCase(), 'F2', 8.5, '0.78 0.84 0.98');
  const titleLines = wrapText(title, 56);
  let titleY = PAGE_H - 87;
  for (const tLine of titleLines.slice(0, 2)) {
    drawText(MARGIN_X + 16, titleY, tLine, 'F2', 14.5, '1 1 1');
    titleY -= 17;
  }
  drawText(
    MARGIN_X + 16,
    PAGE_H - 115,
    `Course: ${courseName}   |   Author: ${author}`,
    'F1',
    8.5,
    '0.86 0.90 0.99'
  );

  cursorY = PAGE_H - 144;

  for (const sec of sections) {
    ensureSpace(44);
    drawText(MARGIN_X, cursorY, sec.heading, 'F2', 12, '0.16 0.20 0.42');
    cursorY -= 6;
    drawRule(cursorY, '0.78 0.82 0.94', 0.8);
    cursorY -= 15;

    for (const block of sec.blocks || []) {
      if (block.type === 'paragraph') {
        const lines = wrapText(block.text, 88);
        for (const line of lines) {
          ensureSpace(16);
          drawText(MARGIN_X, cursorY, line, 'F1', 10, '0.18 0.22 0.29');
          cursorY -= 14;
        }
        cursorY -= 4;
      } else if (block.type === 'bullets') {
        for (const item of block.items || []) {
          const lines = wrapText(item, 83);
          lines.forEach((line, idx) => {
            ensureSpace(15);
            if (idx === 0) {
              drawText(MARGIN_X + 8, cursorY, '*', 'F2', 10, '0.24 0.30 0.65');
            }
            drawText(MARGIN_X + 20, cursorY, line, 'F1', 10, '0.18 0.22 0.29');
            cursorY -= 14;
          });
        }
        cursorY -= 4;
      } else if (block.type === 'code') {
        const codeLines = [];
        for (const rawLine of block.lines || []) {
          codeLines.push(...wrapText(rawLine, 82));
        }
        const boxHeight = codeLines.length * 13 + 14;
        ensureSpace(boxHeight + 8);
        ops.push(`q 0.95 0.96 0.98 rg ${MARGIN_X} ${cursorY - boxHeight + 10} ${PAGE_W - MARGIN_X * 2} ${boxHeight} re f Q`);
        ops.push(`q 0.84 0.87 0.92 RG 0.6 w ${MARGIN_X} ${cursorY - boxHeight + 10} ${PAGE_W - MARGIN_X * 2} ${boxHeight} re S Q`);
        let codeY = cursorY - 5;
        for (const cLine of codeLines) {
          drawText(MARGIN_X + 10, codeY, cLine, 'F3', 9, '0.12 0.16 0.24');
          codeY -= 13;
        }
        cursorY -= boxHeight + 8;
      }
    }
    cursorY -= 6;
  }

  pushPage();

  // Add consistent page footer to every page
  const totalPages = pages.length;
  const finalizedStreams = pages.map((content, idx) => {
    const footerOps = [
      `q 0.5 w 0.86 0.88 0.92 RG ${MARGIN_X} 42 m ${PAGE_W - MARGIN_X} 42 l S Q`,
      `BT /F1 8.5 Tf 0.45 0.49 0.56 rg 1 0 0 1 ${MARGIN_X} 29 Tm (${escapePdfString(
        `Capacity Connect LMS | ${title}`
      )}) Tj ET`,
      `BT /F1 8.5 Tf 0.45 0.49 0.56 rg 1 0 0 1 ${PAGE_W - MARGIN_X - 58} 29 Tm (${escapePdfString(
        `Page ${idx + 1} of ${totalPages}`
      )}) Tj ET`,
    ].join('\n');
    return `${content}\n${footerOps}`;
  });

  // Assemble PDF objects:
  // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold, 5: Courier, then [Page, Content] pairs
  const objects = [];
  const pageObjectIds = [];
  const baseObjId = 6;
  for (let i = 0; i < finalizedStreams.length; i++) {
    pageObjectIds.push(baseObjId + i * 2);
  }

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>\nendobj\n`
  );
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');
  objects.push('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>\nendobj\n');

  finalizedStreams.forEach((streamStr, idx) => {
    const pageId = baseObjId + idx * 2;
    const contentId = pageId + 1;
    const streamBytes = Buffer.byteLength(streamStr, 'latin1');

    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${streamBytes} >>\nstream\n${streamStr}\nendstream\nendobj\n`
    );
  });

  const chunks = ['%PDF-1.4\n'];
  const offsets = [0];
  let byteOffset = Buffer.byteLength(chunks[0], 'latin1');

  for (const objStr of objects) {
    offsets.push(byteOffset);
    chunks.push(objStr);
    byteOffset += Buffer.byteLength(objStr, 'latin1');
  }

  const xrefOffset = byteOffset;
  const xrefLines = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`];
  for (let i = 1; i <= objects.length; i++) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  chunks.push(xrefLines.join(''), trailer);
  return Buffer.from(chunks.join(''), 'latin1');
}

/**
 * Canonical DBMS Study Material PDFs attached to the DBMS course.
 */
export const DBMS_PDF_SPECS = [
  {
    fileName: 'DBMS_ER_Modeling_and_Normalization_Notes.pdf',
    title: 'ER Modeling & Database Normalization (1NF - BCNF) Notes',
    topic: 'ER Modeling & Normalization',
    durationMinutes: 25,
    content:
      'Downloadable PDF guide covering Entity-Relationship diagrams, primary/foreign keys, functional dependencies, 1NF, 2NF, 3NF, and BCNF with worked decomposition examples.',
    pdfData: {
      title: 'ER Modeling & Database Normalization (1NF - BCNF) Notes',
      subtitle: 'DBMS Core Reference Guide',
      sections: [
        {
          heading: '1. Entity-Relationship (ER) Modeling Fundamentals',
          blocks: [
            {
              type: 'paragraph',
              text: 'Entity-Relationship modeling captures real-world business objects (Entities), their properties (Attributes), and associations (Relationships) before mapping to relational tables.',
            },
            {
              type: 'bullets',
              items: [
                'Strong vs. Weak Entities: A strong entity has its own Primary Key (e.g., Student_ID), while a weak entity depends on an owner entity and uses a partial key + foreign key.',
                'Primary Key (PK): Uniquely identifies each tuple in a relation and cannot be NULL.',
                'Foreign Key (FK): References the Primary Key of another relation to enforce referential integrity across tables.',
                'Cardinality Constraints: 1:1 (One-to-One), 1:N (One-to-Many), and M:N (Many-to-Many resolved via a junction table).',
              ],
            },
          ],
        },
        {
          heading: '2. Functional Dependencies & Normal Forms (1NF to BCNF)',
          blocks: [
            {
              type: 'paragraph',
              text: 'Normalization systematically eliminates insertion, update, and deletion anomalies by decomposing relations based on functional dependencies (X -> Y).',
            },
            {
              type: 'bullets',
              items: [
                '1NF (First Normal Form): Every attribute holds atomic (indivisible) values; no repeating groups or nested arrays.',
                '2NF (Second Normal Form): Relation is in 1NF and has no partial dependencies (no non-prime attribute depends on a proper subset of a composite candidate key).',
                '3NF (Third Normal Form): Relation is in 2NF and has no transitive dependencies (for every X -> Y, either X is a superkey or Y is a prime attribute).',
                'BCNF (Boyce-Codd Normal Form): Stronger than 3NF; for every non-trivial dependency X -> Y, X must be a superkey.',
              ],
            },
          ],
        },
        {
          heading: '3. Worked Decomposition Example',
          blocks: [
            {
              type: 'code',
              lines: [
                'Unnormalized: Enrollment(StudentID, CourseID, StudentName, Dept, DeptHead)',
                'FDs: StudentID -> StudentName;  CourseID -> Dept;  Dept -> DeptHead',
                'Decomposed BCNF Relations:',
                '  Students(StudentID PK, StudentName)',
                '  Departments(Dept PK, DeptHead)',
                '  Courses(CourseID PK, Dept FK)',
                '  Enrollments(StudentID FK, CourseID FK, PRIMARY KEY(StudentID, CourseID))',
              ],
            },
          ],
        },
      ],
    },
  },
  {
    fileName: 'DBMS_SQL_Queries_and_Joins_Cheatsheet.pdf',
    title: 'SQL Queries, Joins, Aggregations & Subqueries Cheatsheet',
    topic: 'SQL Queries & Joins',
    durationMinutes: 20,
    content:
      'Downloadable SQL cheatsheet covering DDL, DML, INNER/LEFT/RIGHT joins, GROUP BY, HAVING filters, and correlated subqueries.',
    pdfData: {
      title: 'SQL Queries, Joins, Aggregations & Subqueries Cheatsheet',
      subtitle: 'DBMS Practical SQL Reference',
      sections: [
        {
          heading: '1. DDL & DML Core Commands',
          blocks: [
            {
              type: 'bullets',
              items: [
                'DDL (Data Definition Language): CREATE TABLE, ALTER TABLE, DROP TABLE, CREATE INDEX.',
                'DML (Data Manipulation Language): SELECT, INSERT INTO, UPDATE ... SET, DELETE FROM.',
                'Execution Order: FROM / JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY -> LIMIT.',
              ],
            },
            {
              type: 'code',
              lines: [
                'CREATE TABLE Enrollments (',
                '  id INT PRIMARY KEY,',
                '  learner_id INT NOT NULL REFERENCES Users(id),',
                '  course_id INT NOT NULL REFERENCES Courses(id),',
                '  score NUMERIC(5,2) CHECK (score >= 0 AND score <= 100)',
                ');',
              ],
            },
          ],
        },
        {
          heading: '2. Relational Joins (INNER, LEFT, RIGHT, FULL)',
          blocks: [
            {
              type: 'bullets',
              items: [
                'INNER JOIN: Returns only rows with matching join keys in both left and right tables.',
                'LEFT JOIN (LEFT OUTER): Returns all rows from the left table and matched rows from the right (NULL when unmatched).',
                'RIGHT JOIN (RIGHT OUTER): Returns all rows from the right table and matched rows from the left.',
              ],
            },
            {
              type: 'code',
              lines: [
                'SELECT u.name, c.title, e.progress_pct',
                'FROM Users u',
                'INNER JOIN Enrollments e ON e.learner_id = u.id',
                'LEFT JOIN Courses c ON c.id = e.course_id',
                'WHERE u.role = \'learner\';',
              ],
            },
          ],
        },
        {
          heading: '3. GROUP BY, HAVING & Subqueries',
          blocks: [
            {
              type: 'paragraph',
              text: 'Use WHERE to filter individual rows before grouping, and HAVING to filter aggregated groups after GROUP BY.',
            },
            {
              type: 'code',
              lines: [
                'SELECT course_id, COUNT(*) AS learners, ROUND(AVG(score), 1) AS avg_score',
                'FROM QuizAttempts',
                'WHERE passed = TRUE',
                'GROUP BY course_id',
                'HAVING COUNT(*) >= 3;',
                '',
                '-- Correlated Subquery: learners scoring above their course average',
                'SELECT learner_id, score FROM QuizAttempts q1',
                'WHERE score > (SELECT AVG(q2.score) FROM QuizAttempts q2 WHERE q2.course_id = q1.course_id);',
              ],
            },
          ],
        },
      ],
    },
  },
  {
    fileName: 'DBMS_Transactions_and_ACID_Properties_Guide.pdf',
    title: 'Transactions, ACID Properties & Concurrency Control Guide',
    topic: 'Transactions & ACID Properties',
    durationMinutes: 22,
    content:
      'Downloadable guide detailing Atomicity, Consistency, Isolation, Durability, Two-Phase Locking (2PL), deadlock handling, and MVCC isolation levels.',
    pdfData: {
      title: 'Transactions, ACID Properties & Concurrency Control Guide',
      subtitle: 'DBMS Reliability & Concurrency',
      sections: [
        {
          heading: '1. The Four ACID Guarantees',
          blocks: [
            {
              type: 'paragraph',
              text: 'A database transaction is a logical unit of work that must transition the database from one consistent state to another, even under concurrent access or system crashes.',
            },
            {
              type: 'bullets',
              items: [
                'Atomicity (All-or-Nothing): Either every operation in the transaction commits, or all effects are rolled back via the undo log.',
                'Consistency: Transactions preserve all schema constraints, triggers, and integrity rules.',
                'Isolation: Concurrent transactions execute without interfering with one another as if serialized.',
                'Durability: Once committed, changes survive power loss via Write-Ahead Logging (WAL) flushed to stable storage.',
              ],
            },
          ],
        },
        {
          heading: '2. Concurrency Anomalies & SQL Isolation Levels',
          blocks: [
            {
              type: 'bullets',
              items: [
                'Dirty Read: Reading uncommitted data written by another active transaction that may later abort.',
                'Non-Repeatable Read: Re-reading a row yields different values because another transaction committed an update.',
                'Phantom Read: Re-running a range query returns newly inserted rows matching the WHERE predicate.',
                'SQL Standard Levels: READ UNCOMMITTED -> READ COMMITTED -> REPEATABLE READ -> SERIALIZABLE.',
              ],
            },
          ],
        },
        {
          heading: '3. Two-Phase Locking (2PL), Deadlocks & MVCC',
          blocks: [
            {
              type: 'bullets',
              items: [
                'Strict 2PL: Transactions acquire Shared (S) locks for reads and Exclusive (X) locks for writes, holding all locks until COMMIT or ROLLBACK.',
                'Deadlock Handling: Prevent via Wait-Die / Wound-Wait timestamps, or detect via Wait-For Graph cycles and abort the lowest-cost victim.',
                'MVCC (Multi-Version Concurrency Control): Readers read a consistent snapshot without blocking writers, widely used in PostgreSQL and InnoDB.',
              ],
            },
            {
              type: 'code',
              lines: [
                'BEGIN TRANSACTION;',
                '  UPDATE Accounts SET balance = balance - 500 WHERE id = 101;',
                '  UPDATE Accounts SET balance = balance + 500 WHERE id = 202;',
                'COMMIT; -- WAL flushed before commit acknowledgement',
              ],
            },
          ],
        },
      ],
    },
  },
];

/**
 * Writes all DBMS mock PDFs into targetDir and returns metadata keyed by fileName.
 */
export async function writeDbmsPdfsToDirectory(targetDir, authorName = 'Ekata Mukewar') {
  await fs.mkdir(targetDir, { recursive: true });
  const results = [];
  for (const spec of DBMS_PDF_SPECS) {
    const buffer = buildStudyGuidePdfBuffer({
      ...spec.pdfData,
      author: authorName,
    });
    const fullPath = path.join(targetDir, spec.fileName);
    await fs.writeFile(fullPath, buffer);
    results.push({
      spec,
      fullPath,
      fileSize: buffer.length,
      buffer,
    });
  }
  return results;
}
