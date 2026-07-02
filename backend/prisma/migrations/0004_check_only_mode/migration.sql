-- Режим «только проверка» без рерайта
ALTER TYPE "ProcessMode" ADD VALUE IF NOT EXISTS 'check_only';
