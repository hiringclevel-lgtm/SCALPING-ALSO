import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import multer from "multer";
import csv from "csv-parser";
import fs from "fs";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { STEAPRStrategy, Shekhar2Strategy, ProprietaryStrategy } from "./src/server/strategyEngine.ts";
import type { OHLCV, StrategyEngine } from "./src/server/strategyEngine.ts";

import { getFirestore } from "firebase-admin/firestore";

// Initialize Firebase Admin (using default credentials or project ID)
// In a real production environment, you'd provide service account credentials
try {
  const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    initializeApp({ projectId: config.projectId });
  } else {
    initializeApp();
  }
} catch (error) {
  console.error("Firebase Admin init error:", error);
}

const upload = multer({ dest: "uploads/" });
const strategyEngine = new STEAPRStrategy();
let isStrategyActive = true;

// Auth Middleware
const authenticateUser = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing or invalid token format' });
  }

  const idToken = authHeader.split('Bearer ')[1];
  if (!idToken || idToken === 'undefined' || idToken === 'null') {
    return res.status(401).json({ error: 'Unauthorized: Token is empty or undefined. Please log in again.' });
  }

  try {
    const decodedToken = await getAuth().verifyIdToken(idToken);
    (req as any).user = decodedToken;
    next();
  } catch (error: any) {
    console.error('Error verifying auth token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token', details: error.message });
  }
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Toggle Strategy
  app.post("/api/strategy/toggle", authenticateUser, (req, res) => {
    const { active } = req.body;
    if (typeof active === 'boolean') {
      isStrategyActive = active;
      res.json({ success: true, isStrategyActive });
    } else {
      res.status(400).json({ error: "Invalid payload" });
    }
  });

  app.get("/api/strategy/status", authenticateUser, (req, res) => {
    res.json({ isStrategyActive });
  });

  // Webhook for Broker APIs (Zerodha, Angel, Dhan)
  app.post("/api/webhook/market-data", (req, res) => {
    if (!isStrategyActive) {
      return res.json({ status: "ignored", reason: "Strategy is currently disabled" });
    }

    const data: OHLCV[] = req.body.data; // Expecting an array of OHLCV
    if (!data || !Array.isArray(data) || data.length === 0) {
      return res.status(400).json({ error: "Invalid market data format" });
    }

    try {
      const signal = strategyEngine.processData(data);
      if (signal) {
        // In a real app, we would save this to Firestore and notify users
        console.log("Generated Signal:", signal);
        res.json({ success: true, signal });
      } else {
        res.json({ success: true, message: "No signal generated" });
      }
    } catch (error: any) {
      console.error("Strategy execution error:", error);
      res.status(500).json({ error: "Strategy execution failed", details: error.message });
    }
  });

  // Upload CSV and process signals (Protected)
  app.post("/api/upload-csv", authenticateUser, upload.single("file"), (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const strategyId = req.body.strategy || 'STEAPR';
    let engine: StrategyEngine;

    if (strategyId === 'EMA_CROSS') {
      // Placeholder for EMA_CROSS
      engine = new Shekhar2Strategy(); // Using Shekhar2 as placeholder for now if needed, or we can just map it
    } else if (strategyId === 'SHEKHAR-2') {
      engine = new Shekhar2Strategy();
    } else if (strategyId === 'PROPRIETARY') {
      engine = new ProprietaryStrategy();
    } else {
      engine = new STEAPRStrategy();
    }

    let responseSent = false;
    const results: any[] = [];
    fs.createReadStream(req.file.path)
      .pipe(csv())
      .on("error", (error) => {
        console.error("CSV Parsing Error:", error);
        if (!responseSent) {
          responseSent = true;
          res.status(400).json({ error: "Failed to parse CSV file", details: error.message });
        }
      })
      .on("data", (data) => results.push(data))
      .on("end", () => {
        if (responseSent) return;
        responseSent = true;
        try {
          // Remove file after processing safely
          try {
            fs.unlinkSync(req.file!.path);
          } catch (e) {
            console.warn("Could not delete temp file:", e);
          }
          
          // Map CSV to OHLCV format
          let ohlcvData: OHLCV[] = results.map(row => {
            // Helper to clean and parse numbers that might have commas (e.g., "6,642.00")
            const parseNum = (val: any) => {
              if (typeof val === 'string') {
                return parseFloat(val.replace(/,/g, ''));
              }
              return parseFloat(val) || 0;
            };

            // Try to find columns case-insensitively, ignoring BOM and whitespace
            const getCol = (names: string[]) => {
              for (const name of names) {
                const key = Object.keys(row).find(k => k.replace(/^\uFEFF/, '').trim().toLowerCase() === name.toLowerCase());
                if (key && row[key] !== undefined) return row[key];
              }
              return "0";
            };

            return {
              time: getCol(['Date', 'time', 'timestamp']) || new Date().toISOString(),
              open: parseNum(getCol(['Open'])),
              high: parseNum(getCol(['High'])),
              low: parseNum(getCol(['Low'])),
              close: parseNum(getCol(['Close', 'LTP'])), // Fallback to LTP if Close is missing/weird
              volume: parseNum(getCol(['Volume', 'Vol']))
            };
          }).filter(d => !isNaN(d.close) && d.close > 0 && !isNaN(d.high) && !isNaN(d.low) && !isNaN(d.open));

          if (ohlcvData.length === 0) {
            return res.status(400).json({ error: "Invalid CSV format. Need Open, High, Low, Close columns." });
          }

          // If data is descending (newest first like NSE bhavcopy), reverse it for indicators
          if (ohlcvData.length > 1) {
            const firstTime = new Date(ohlcvData[0].time).getTime();
            const lastTime = new Date(ohlcvData[ohlcvData.length - 1].time).getTime();
            if (firstTime > lastTime || isNaN(firstTime)) {
              // If dates are unparseable or descending, just reverse it assuming standard end-of-day CSVs are often newest-first
              ohlcvData.reverse();
            }
          }

          const fileNameSymbol = req.file!.originalname.replace('.csv', '').toUpperCase();

          // Process through strategy engine
          const signals = [];
          // Simulate streaming data to the engine
          for (let i = Math.max(0, ohlcvData.length - 100); i < ohlcvData.length; i++) {
            const slice = ohlcvData.slice(0, i + 1);
            const signal = engine.processData(slice);
            if (signal) {
              signals.push({
                id: `sig-${Date.now()}-${i}`,
                symbol: fileNameSymbol,
                ...signal
              });
            }
          }

          res.json({ success: true, signals: signals.reverse() }); // Newest first
        } catch (error: any) {
          console.error("Error processing CSV:", error);
          res.status(500).json({ error: "Failed to process CSV data", details: error.message });
        }
      });
  });

  // Execute Order via Broker API
  app.post("/api/execute-order", authenticateUser, async (req, res) => {
    try {
      const userId = (req as any).user.uid;
      const { signal } = req.body;

      if (!signal || !signal.symbol) {
        return res.status(400).json({ error: "Invalid signal data" });
      }

      const db = getFirestore();
      const userDoc = await db.collection('users').doc(userId).get();

      if (!userDoc.exists) {
        return res.status(404).json({ error: "User profile not found" });
      }

      const userData = userDoc.data();
      if (!userData?.brokerConnected) {
        return res.status(400).json({ error: "No broker connected" });
      }

      if (userData.brokerName !== 'Dhan') {
        return res.status(400).json({ error: `Execution for ${userData.brokerName} is not yet implemented. Only Dhan is supported currently.` });
      }

      const clientId = userData.brokerClientId;
      const accessToken = userData.brokerApiSecret;

      if (!clientId || !accessToken) {
        return res.status(400).json({ error: "Broker credentials missing. Please reconnect your broker." });
      }

      // Dhan API Call
      // Documentation: https://dhanhq.co/docs/v2/orders/
      const response = await fetch('https://api.dhan.co/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'access-token': accessToken,
          'client-id': clientId
        },
        body: JSON.stringify({
          dhanClientId: clientId,
          transactionType: signal.signal === 'BUY' ? 'BUY' : 'SELL',
          exchangeSegment: 'NSE_EQ',
          productType: 'INTRADAY',
          orderType: 'MARKET',
          validity: 'DAY',
          tradingSymbol: signal.symbol.replace('.NS', ''), // Clean up Yahoo symbol for Dhan
          securityId: '11536', // Note: Dhan requires a specific securityId. We use a dummy for prototype.
          quantity: 1,
          disclosedQuantity: 0,
          price: 0,
          triggerPrice: 0,
          afterMarketOrder: false,
          amoTime: 'OPEN',
          boProfitValue: 0,
          boStopLossValue: 0,
          drvExpiryDate: null,
          drvOptionType: null,
          drvStrikePrice: 0
        })
      });

      const data = await response.json();
      
      // Dhan returns 200 even for errors sometimes, but with an errorCode
      if (!response.ok || data.errorCode) {
        throw new Error(data.errorMessage || data.error || `Dhan API Error: ${response.statusText}`);
      }

      res.json({ success: true, dhanResponse: data });

    } catch (error: any) {
      console.error("Order execution error:", error);
      res.status(500).json({ error: "Failed to execute order", details: error.message });
    }
  });

  // Yahoo Finance Proxy for Historical Data
  app.get("/api/history", authenticateUser, async (req, res) => {
    const { symbol, range = "1y", interval = "1d" } = req.query;
    if (!symbol) {
      return res.status(400).json({ error: "Symbol is required" });
    }

    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?range=${range}&interval=${interval}`;
      const response = await fetch(url);
      
      if (!response.ok) {
        throw new Error(`Yahoo Finance API error: ${response.statusText}`);
      }
      
      const data = await response.json();
      const result = data.chart?.result?.[0];
      
      if (!result || !result.timestamp) {
        return res.json({ success: true, data: [] });
      }

      const timestamps = result.timestamp;
      const quote = result.indicators.quote[0];
      
      const formattedData = timestamps.map((t: number, index: number) => ({
        time: t, // lightweight-charts expects unix timestamp in seconds for daily/intraday
        open: quote.open[index],
        high: quote.high[index],
        low: quote.low[index],
        close: quote.close[index],
        volume: quote.volume[index]
      })).filter((d: any) => d.open !== null && d.close !== null);

      res.json({ success: true, data: formattedData });
    } catch (error: any) {
      console.error("Error fetching historical data:", error);
      res.status(500).json({ error: "Failed to fetch market data", details: error.message });
    }
  });

  // Global Error Handler to ensure JSON responses for API errors
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error("Global Error:", err);
    if (req.path.startsWith('/api/')) {
      res.status(err.status || 500).json({ 
        error: err.message || "Internal Server Error",
        details: err.stack
      });
    } else {
      next(err);
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
