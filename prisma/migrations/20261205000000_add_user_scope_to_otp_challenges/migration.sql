-- Add owner scoping for account-security OTP challenges.
-- The nullable column preserves compatibility with signup challenges, which are
-- created before an account exists.
ALTER TABLE public."OtpChallenge"
  ADD COLUMN IF NOT EXISTS "userId" TEXT;

CREATE INDEX IF NOT EXISTS "OtpChallenge_userId_purpose_createdAt_idx"
  ON public."OtpChallenge" ("userId", "purpose", "createdAt");
