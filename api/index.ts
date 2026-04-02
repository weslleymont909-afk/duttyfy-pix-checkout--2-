import express from "express";
import axios from "axios";
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDoc, updateDoc } from 'firebase/firestore';
import path from "path";

// Load Firebase config (flexible for Vercel/AI Studio)
let firebaseConfig;
try {
  // @ts-ignore
  firebaseConfig = await import('../firebase-applet-config.json', { with: { type: 'json' } }).then(m => m.default);
} catch (e) {
  firebaseConfig = {
    apiKey: process.env.FIREBASE_API_KEY,
    authDomain: process.env.FIREBASE_AUTH_DOMAIN,
    projectId: process.env.FIREBASE_PROJECT_ID,
    appId: process.env.FIREBASE_APP_ID,
    firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID
  };
}

// Initialize Firebase
const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);

const app = express();
app.use(express.json());

const DUTTYFY_URL = process.env.DUTTYFY_PIX_URL_ENCRYPTED;

// Helper for exponential backoff retry
async function axiosWithRetry(config: any, retries = 3, delay = 1000): Promise<any> {
  try {
    return await axios(config);
  } catch (error: any) {
    const is5xx = error.response && error.response.status >= 500;
    const isNetworkError = !error.response;
    
    if ((is5xx || isNetworkError) && retries > 0) {
      console.log(`Retrying Duttyfy API... (${retries} left)`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return axiosWithRetry(config, retries - 1, delay * 2);
    }
    throw error;
  }
}

// API Routes
app.post("/api/pix/create", async (req, res) => {
  try {
    const { customer, amount, item, utm } = req.body;

    if (!DUTTYFY_URL) {
      return res.status(500).json({ error: "DUTTYFY_PIX_URL_ENCRYPTED not configured" });
    }

    const cleanDocument = customer.document.replace(/\D/g, "");
    const cleanPhone = customer.phone.replace(/\D/g, "");

    const payload = {
      amount: Math.round(amount),
      customer: {
        name: customer.name,
        document: cleanDocument,
        email: customer.email,
        phone: cleanPhone
      },
      item: {
        title: item.title,
        price: Math.round(item.price),
        quantity: item.quantity
      },
      paymentMethod: "PIX",
      utm: utm || ""
    };

    const response = await axiosWithRetry({
      method: "POST",
      url: DUTTYFY_URL,
      data: payload,
      timeout: 15000
    });

    const { pixCode, transactionId, status } = response.data;

    await setDoc(doc(db, "transactions", transactionId), {
      transactionId,
      amount: payload.amount,
      status,
      customer: payload.customer,
      pixCode,
      createdAt: new Date().toISOString(),
      utm: payload.utm
    });

    res.json({ pixCode, transactionId, status });
  } catch (error: any) {
    console.error("Error creating PIX charge:", error.response?.data || error.message);
    res.status(error.response?.status || 500).json({ 
      error: "Failed to create PIX charge",
      details: error.response?.data || error.message
    });
  }
});

app.get("/api/pix/status", async (req, res) => {
  try {
    const { transactionId } = req.query;

    if (!transactionId || typeof transactionId !== "string") {
      return res.status(400).json({ error: "transactionId is required" });
    }

    if (!DUTTYFY_URL) {
      return res.status(500).json({ error: "DUTTYFY_PIX_URL_ENCRYPTED not configured" });
    }

    const docRef = doc(db, "transactions", transactionId);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
      return res.status(404).json({ error: "Transaction not found" });
    }

    const localData = docSnap.data();
    if (localData.status === "COMPLETED") {
      return res.json({ status: "COMPLETED", paidAt: localData.paidAt });
    }

    const response = await axios({
      method: "GET",
      url: `${DUTTYFY_URL}?transactionId=${encodeURIComponent(transactionId)}`,
      timeout: 10000
    });

    const { status, paidAt } = response.data;

    if (status === "COMPLETED") {
      await updateDoc(docRef, {
        status: "COMPLETED",
        paidAt: paidAt || new Date().toISOString()
      });
    }

    res.json({ status, paidAt });
  } catch (error: any) {
    console.error("Error checking PIX status:", error.response?.data || error.message);
    res.status(error.response?.status || 500).json({ 
      error: "Failed to check PIX status",
      details: error.response?.data || error.message
    });
  }
});

export default app;
