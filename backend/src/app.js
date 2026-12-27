import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import { getGazetteer } from "./parse/gazetteer.js";
import { parseAddress } from "./parse/parse.js";
import { validateAddress } from "./parse/validate.js";

const NAME = "Indian Address Parser API";
const SOURCE_NAME = "India Post All India Pincode Directory (data.gov.in)";
const SOURCE_URL = "https://data.gov.in/resource/all-india-pincode-directory-till-last-month";
const PRIVACY_NOTE = "Stateless request processing: request bodies and input addresses are never logged or stored.";

const ENDPOINTS = [
  "GET /health",
  "GET /v1/parse?q=",
  "POST /v1/parse",
  "POST /v1/parse/batch",
  "POST /v1/validate",
  "GET /v1/pincode/:pin",
];

const MAX_INPUT_CHARS = 300;
const MAX_BATCH_ITEMS = 100;

const distDir = fileURLToPath(new URL("../../frontend/dist", import.meta.url));
const PAGES = ["/", "/docs", "/playground", "/status", "/guides", "/about"];

class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function createApp(options = {}) {
  const app = express();
  const gaz = getGazetteer();

  app.set("trust proxy", options.trustProxy ?? 1);
  app.disable("x-powered-by");
  app.use(
    cors({
      origin: "*",
      methods: ["GET", "POST", "HEAD", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Accept"],
    })
  );

  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  app.use(express.json({ limit: "64kb" }));

  const limiter =
    options.rateLimit !== false
      ? rateLimit({
          windowMs: 15 * 60 * 1000,
          limit: options.rateLimitMax ?? 100,
          standardHeaders: false,
          legacyHeaders: false,
          handler: (req, res) =>
            res.set('Retry-After', String(Math.ceil((req.rateLimit.resetTime - Date.now()) / 1000))).status(429).json({
              success: false,
              error: {
                code: "RATE_LIMITED",
                message: "Too many requests. Limit is 100 requests per 15 minutes per IP address.",
              },
            }),
        })
      : (req, res, next) => next();

  const sendOk = (res, data, extraMeta = {}) => {
    res.status(200).json({
      success: true,
      data,
      meta: {
        ...extraMeta,
        latest_fetched_at: gaz.places.meta.fetched_at || "2026-12-03T06:05:52.190Z",
        source: SOURCE_NAME,
        source_url: SOURCE_URL,
        privacy: PRIVACY_NOTE,
      },
    });
  };

  const handleInfo = (req, res) => {
    if (req.path === "/health") {
      res.setHeader("Cache-Control", "no-store");
    }
    sendOk(res, {
      name: NAME,
      description:
        "Free, keyless REST API for parsing Indian postal addresses and validating PIN codes, districts, states, and delivery status.",
      unique_pins: gaz.places.meta.unique_pins,
      unique_districts: gaz.places.meta.unique_districts,
      unique_states: gaz.places.meta.unique_states,
      source_rows: gaz.places.meta.total_rows,
      updated_date: gaz.places.meta.updated_date,
      endpoints: ENDPOINTS,
      limits: {
        max_address_chars: MAX_INPUT_CHARS,
        max_batch_size: MAX_BATCH_ITEMS,
        max_json_body_bytes: 65536,
      },
      rate_limit: "100 requests per 15 minutes per IP address",
      status: "operational",
    });
  };

  app.get("/", (req, res, next) => {
    const htmlPage = path.join(distDir, "index.html");
    if (req.accepts(["json", "html"]) === "html" && fs.existsSync(htmlPage)) {
      res.setHeader("Cache-Control", "public, max-age=0");
      res.sendFile(htmlPage);
      return;
    }
    handleInfo(req, res, next);
  });

  app.get("/health", handleInfo);

  if (fs.existsSync(distDir)) {
    for (const p of PAGES.slice(1)) {
      app.get(p, (req, res, next) => {
        const pageFile = path.join(distDir, p.slice(1), "index.html");
        if (fs.existsSync(pageFile)) {
          res.setHeader("Cache-Control", "public, max-age=0");
          res.sendFile(pageFile);
          return;
        }
        next();
      });
    }
    app.get("/guides/:slug", (req, res, next) => {
      const slug = String(req.params.slug || "").replace(/[^a-z0-9-]/gi, "");
      const pageFile = path.join(distDir, "guides", slug, "index.html");
      if (fs.existsSync(pageFile)) {
        res.setHeader("Cache-Control", "public, max-age=0");
        res.sendFile(pageFile);
        return;
      }
      next();
    });
    for (const txt of ["llms.txt", "llms-full.txt", "robots.txt", "sitemap.xml", "openapi.json"]) {
      app.get(`/${txt}`, (req, res, next) => {
        const assetPath = path.join(distDir, txt);
        if (fs.existsSync(assetPath)) {
          res.setHeader("Cache-Control", "public, max-age=0");
          res.sendFile(assetPath);
          return;
        }
        next();
      });
    }
    app.use(express.static(distDir, { index: false, maxAge: "1d" }));
  }

  function validateSingleText(value) {
    if (typeof value !== "string" || !value.trim()) {
      throw new ApiError(400, "MISSING_INPUT", "Provide a non-empty address string.");
    }
    const clean = value.trim();
    if (clean.length > MAX_INPUT_CHARS) {
      throw new ApiError(
        400,
        "INPUT_TOO_LONG",
        `Address text exceeds maximum length of ${MAX_INPUT_CHARS} characters.`
      );
    }
    return clean;
  }

  const v1 = express.Router();
  v1.use(limiter);

  v1.get("/parse", (req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const raw = validateSingleText(req.query.q);
      sendOk(res, parseAddress(raw));
    } catch (err) {
      next(err);
    }
  });

  v1.post("/parse", (req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const raw = validateSingleText(req.body?.address ?? req.body?.q);
      sendOk(res, parseAddress(raw));
    } catch (err) {
      next(err);
    }
  });

  v1.post("/parse/batch", (req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const items = req.body?.addresses;
      if (!Array.isArray(items) || items.length === 0) {
        throw new ApiError(
          400,
          "INVALID_BATCH",
          "Request body must contain a non-empty 'addresses' array."
        );
      }
      if (items.length > MAX_BATCH_ITEMS) {
        throw new ApiError(
          400,
          "BATCH_LIMIT_EXCEEDED",
          `Batch requests are limited to at most ${MAX_BATCH_ITEMS} addresses.`
        );
      }
      const results = items.map((entry) => parseAddress(validateSingleText(entry)));
      sendOk(res, { count: results.length, items: results });
    } catch (err) {
      next(err);
    }
  });

  v1.get("/parse/batch", (_req, res) => {
    res.status(405).json({
      success: false,
      error: {
        code: "METHOD_NOT_ALLOWED",
        message: 'Use POST /v1/parse/batch with JSON { "addresses": [...] }.',
      },
    });
  });

  function runValidation(rawInput, res, next) {
    try {
      res.setHeader("Cache-Control", "no-store");
      const { pin, district, state } = rawInput || {};
      if (!pin && !district && !state) {
        throw new ApiError(
          400,
          "MISSING_INPUT",
          "Provide at least one of 'pin', 'district', or 'state' to validate."
        );
      }
      const cleanStr = (v) =>
        typeof v === "string" ? v.slice(0, 120) : typeof v === "number" ? String(v).slice(0, 20) : undefined;
      sendOk(
        res,
        validateAddress({
          pin: cleanStr(pin),
          district: cleanStr(district),
          state: cleanStr(state),
        })
      );
    } catch (err) {
      next(err);
    }
  }

  v1.get("/validate", (req, res, next) => runValidation(req.query, res, next));
  v1.post("/validate", (req, res, next) => runValidation(req.body, res, next));

  v1.get("/pincode/:pin", (req, res, next) => {
    try {
      const pin = String(req.params.pin || "").trim();
      if (!/^[1-9][0-9]{5}$/.test(pin)) {
        throw new ApiError(400, "INVALID_PIN", "PIN code must be 6 digits starting with 1-9.");
      }
      const entry = gaz.pincode(pin);
      if (!entry) {
        throw new ApiError(404, "NOT_FOUND", `PIN code '${pin}' not found in India Post directory.`);
      }
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=86400");
      sendOk(res, {
        pin,
        state: entry.state,
        districts: entry.districts,
        deliverable: entry.offices.some((o) => String(o.delivery || "").toLowerCase() === "delivery"),
        offices: entry.offices,
      });
    } catch (err) {
      next(err);
    }
  });

  v1.use((req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: `Endpoint not found: ${req.method} /v1${req.path}`,
      },
    });
  });

  app.use("/v1", v1);

  app.use((err, req, res, _next) => {
    if (err instanceof ApiError) {
      res.status(err.status).json({
        success: false,
        error: { code: err.code, message: err.message },
      });
      return;
    }
    if (err?.type === "entity.too.large" || err?.status === 413) {
      res.status(413).json({
        success: false,
        error: {
          code: "PAYLOAD_TOO_LARGE",
          message: "JSON request body must not exceed 64 KB.",
        },
      });
      return;
    }
    if (err?.type === "entity.parse.failed" || err?.status === 400) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_JSON",
          message: "Malformed JSON request body.",
        },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Unexpected error while processing address request.",
      },
    });
  });

  app.use((req, res) => {
    const notFoundPage = path.join(distDir, "404.html");
    if (req.accepts(["json", "html"]) === "html" && fs.existsSync(notFoundPage)) {
      res.status(404).sendFile(notFoundPage);
      return;
    }
    res.status(404).json({
      success: false,
      error: { code: "NOT_FOUND", message: `Route not found: ${req.path}` },
    });
  });

  return { app };
}
