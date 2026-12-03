CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED');
CREATE TYPE "UserPermission" AS ENUM (
  'INCIDENTS_READ',
  'INCIDENTS_CREATE',
  'INCIDENTS_UPDATE',
  'INCIDENTS_DELETE',
  'USERS_MANAGE',
  'SETTINGS_MANAGE'
);

CREATE TABLE "User" (
  "id" UUID NOT NULL,
  "username" TEXT,
  "email" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "role" "Role" NOT NULL DEFAULT 'USER',
  "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
  "permissions" "UserPermission"[] NOT NULL DEFAULT ARRAY['INCIDENTS_READ', 'INCIDENTS_UPDATE']::"UserPermission"[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
