-- One-time cleanup for databases created before CardDetails stopped storing card secrets.
-- Hibernate (ddl-auto=update) adds the new card_number_masked column but never drops old ones.
-- Back up the database first. Nothing in the app ever wrote to card_details, so it should be empty.
USE loqma;

SELECT COUNT(*) AS rows_in_card_details FROM card_details;

ALTER TABLE card_details DROP COLUMN cvv;
ALTER TABLE card_details DROP COLUMN card_number;
