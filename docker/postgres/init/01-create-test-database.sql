-- Runs once, when the database volume is first initialised.
-- The integration test suite migrates and resets this database independently
-- of the development database.
CREATE DATABASE finance_dashboard_test OWNER finance;
