ALTER TABLE "users"
  ALTER COLUMN "password_hash" DROP NOT NULL,
  ADD COLUMN "google_subject" VARCHAR(255),
  ADD CONSTRAINT "users_at_least_one_auth_method_check"
    CHECK ("password_hash" IS NOT NULL OR "google_subject" IS NOT NULL);

CREATE UNIQUE INDEX "users_google_subject_key" ON "users"("google_subject");

CREATE TABLE "oauth_login_attempts" (
  "id" UUID NOT NULL,
  "state_hash" CHAR(64) NOT NULL,
  "nonce" VARCHAR(128) NOT NULL,
  "code_verifier" VARCHAR(256) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,

  CONSTRAINT "oauth_login_attempts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "oauth_login_attempts_state_hash_key" ON "oauth_login_attempts"("state_hash");
CREATE INDEX "oauth_login_attempts_expires_at_idx" ON "oauth_login_attempts"("expires_at");
