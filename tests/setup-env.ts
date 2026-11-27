// Loaded by integration tests: point the app at the test database before any import of the db client.
import "dotenv/config";
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST ?? "postgres://shopagent:shopagent@localhost:5432/shopagent_test";
process.env.TIKTOK_CLIENT = "mock";
process.env.ANTHROPIC_API_KEY = "";
process.env.RESEND_API_KEY = "";
process.env.TRIGGER_SECRET_KEY = "";
process.env.ENCRYPTION_KEY ||= Buffer.alloc(32, 7).toString("base64");
