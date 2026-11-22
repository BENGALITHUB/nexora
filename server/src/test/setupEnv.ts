process.env.NODE_ENV = "test";
process.env.MONGO_URI = "mongodb://127.0.0.1:27017/nexora-test";
process.env.MONGO_DB_NAME = "nexora-test";
process.env.JWT_ACCESS_SECRET =
    "test-access-secret-that-is-at-least-32-characters";
process.env.JWT_REFRESH_SECRET =
    "test-refresh-secret-that-is-at-least-32-characters";
process.env.COOKIE_SECRET = "test-cookie-secret-that-is-at-least-32-characters";
process.env.OTP_HMAC_SECRET =
    "test-otp-hmac-secret-that-is-at-least-32-characters";
process.env.SMTP_HOST = "smtp.example.test";
process.env.SMTP_PORT = "465";
process.env.SMTP_USER = "noreply@example.test";
process.env.SMTP_APP_PASSWORD = "test-only-placeholder";
