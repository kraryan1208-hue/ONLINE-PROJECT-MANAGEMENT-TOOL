-- Runs once when the Docker MySQL container is first created.
-- Lets the app user also manage the separate database used by the automated API tests.
CREATE DATABASE IF NOT EXISTS project_management_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON project_management_test.* TO 'opmt'@'%';
FLUSH PRIVILEGES;
