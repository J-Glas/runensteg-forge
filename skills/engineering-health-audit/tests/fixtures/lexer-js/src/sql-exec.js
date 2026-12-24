// A template passed to a database handle is SQL, not a shell command: the shell rule must not
// claim it, and the SQL path here is parameterless by design of the fixture.
export function createTable(db, table) {
  db.exec(`CREATE TABLE "${table}" (id INTEGER PRIMARY KEY)`);
  return db.exec(`
    ALTER TABLE ${table} ADD COLUMN note TEXT
  `);
}
