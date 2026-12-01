// Every test file gets a fresh in-memory database instead of the real liftapp.db.
process.env.LIFTAPP_DB = ':memory:';
