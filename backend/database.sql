CREATE DATABASE IF NOT EXISTS talatrack CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE talatrack;

CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS products (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  code          VARCHAR(50)   NOT NULL UNIQUE,
  name          VARCHAR(255)  NOT NULL,
  category      VARCHAR(255)  NOT NULL DEFAULT '',
  price         DECIMAL(12,2) NOT NULL DEFAULT 0,
  stock         INT           NOT NULL DEFAULT 0,
  minimum_stock INT           NOT NULL DEFAULT 0,
  maximum_stock INT           NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS service_catalog (
  id    INT AUTO_INCREMENT PRIMARY KEY,
  code  VARCHAR(50)   NOT NULL UNIQUE,
  name  VARCHAR(255)  NOT NULL,
  price DECIMAL(12,2) NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS stock_movements (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  moved_at      DATETIME     NOT NULL,
  product_code  VARCHAR(50)  NULL,
  product_name  VARCHAR(255) NOT NULL DEFAULT '',
  movement_type VARCHAR(20)  NOT NULL,
  quantity      INT          NOT NULL,
  customer      VARCHAR(255) NOT NULL DEFAULT '',
  reason        TEXT         NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sales (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(50)   NOT NULL UNIQUE,
  sold_at      DATETIME      NOT NULL,
  sale_type    VARCHAR(30)   NOT NULL DEFAULT 'Product',
  description  VARCHAR(255)  NOT NULL DEFAULT '',
  product_code VARCHAR(50)   NULL,
  quantity     INT           NOT NULL DEFAULT 0,
  price        DECIMAL(12,2) NOT NULL DEFAULT 0,
  total        DECIMAL(12,2) NOT NULL DEFAULT 0,
  customer     VARCHAR(255)  NOT NULL DEFAULT ''
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS repairs (
  id                 INT AUTO_INCREMENT PRIMARY KEY,
  code               VARCHAR(50)   NOT NULL UNIQUE,
  repair_number      VARCHAR(20)   NOT NULL UNIQUE,
  repair_date        DATE          NULL,
  claim_date         DATE          NULL,
  customer           VARCHAR(255)  NOT NULL DEFAULT '',
  contact            VARCHAR(50)   NOT NULL DEFAULT '',
  brand              VARCHAR(255)  NOT NULL DEFAULT '',
  model              VARCHAR(255)  NOT NULL DEFAULT '',
  complaint          TEXT          NULL,
  service_fee        DECIMAL(12,2) NOT NULL DEFAULT 0,
  discount           DECIMAL(12,2) NOT NULL DEFAULT 0,
  total              DECIMAL(12,2) NOT NULL DEFAULT 0,
  status             VARCHAR(30)   NOT NULL DEFAULT 'Pending',
  payment_method     VARCHAR(30)   NOT NULL DEFAULT 'Cash',
  removed_from_queue TINYINT(1)    NOT NULL DEFAULT 0
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS repair_services (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  repair_id INT           NOT NULL,
  name      VARCHAR(255)  NOT NULL,
  price     DECIMAL(12,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS repair_parts (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  repair_id    INT           NOT NULL,
  product_code VARCHAR(50)   NULL,
  name         VARCHAR(255)  NOT NULL DEFAULT '',
  quantity     INT           NOT NULL DEFAULT 0,
  price        DECIMAL(12,2) NOT NULL DEFAULT 0,
  total        DECIMAL(12,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS repair_notes (
  id        INT AUTO_INCREMENT PRIMARY KEY,
  repair_id INT      NOT NULL,
  noted_at  DATETIME NOT NULL,
  note      TEXT     NOT NULL,
  FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS repair_status_history (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  repair_id   INT         NOT NULL,
  from_status VARCHAR(30) NULL,
  to_status   VARCHAR(30) NOT NULL,
  changed_at  DATETIME    NOT NULL,
  FOREIGN KEY (repair_id) REFERENCES repairs(id) ON DELETE CASCADE
) ENGINE=InnoDB;
